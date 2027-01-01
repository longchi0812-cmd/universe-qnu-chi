import { useEffect, useRef, useState } from 'react';
import {
  fetchConversations,
  fetchMessagesWithPartner,
  markConversationRead,
  reactToMessage,
  sendDirectMessage,
} from '../services/chatService';
import { resolveMediaUrl } from '../services/postService';

const MSG_REACTIONS = [
  { type: 'LIKE', icon: '👍' },
  { type: 'HEART', icon: '❤️' },
  { type: 'HAHA', icon: '😂' },
  { type: 'SAD', icon: '😢' },
];

export default function ChatPage({ user, socket, onlineUserIds = [] }) {
  const [conversations, setConversations] = useState([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState(null);
  const [partner, setPartner] = useState(null);
  const [messages, setMessages] = useState([]);

  const [text, setText] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [showMarketForm, setShowMarketForm] = useState(false);
  const [marketForm, setMarketForm] = useState({ itemTitle: '', priceText: '', note: '' });

  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const bottomRef = useRef(null);
  const selectedPartnerRef = useRef(null);
  selectedPartnerRef.current = selectedPartnerId;

  const onlineSet = new Set(onlineUserIds);

  useEffect(() => {
    let active = true;
    setLoadingList(true);
    fetchConversations()
      .then((data) => {
        if (!active) return;
        const list = data.conversations || [];
        setConversations(list);
        if (list.length > 0 && !selectedPartnerRef.current) {
          setSelectedPartnerId(list[0].id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải danh sách hội thoại.');
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedPartnerId) return;
    let active = true;
    setLoadingMessages(true);
    setError('');

    fetchMessagesWithPartner(selectedPartnerId)
      .then((data) => {
        if (!active) return;
        setPartner(data.partner);
        setMessages(data.messages || []);
        setConversations((prev) =>
          prev.map((c) => (c.id === selectedPartnerId ? { ...c, unreadCount: 0 } : c))
        );
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải tin nhắn.');
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });

    return () => {
      active = false;
    };
  }, [selectedPartnerId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = ({ message }) => {
      const activePartner = selectedPartnerRef.current;
      const isCurrentChat =
        message.senderId === activePartner || message.receiverId === activePartner;

      if (isCurrentChat) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message];
        });
        if (message.senderId === activePartner) {
          markConversationRead(activePartner).catch(() => {});
        }
      }

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== message.senderId && c.id !== message.receiverId) return c;
          return {
            ...c,
            lastMessage: {
              id: message.id,
              content:
                message.content ||
                (message.imageUrl ? '[Hình ảnh]' : '[Giao dịch chợ]'),
              senderId: message.senderId,
              createdAt: message.createdAt,
            },
            unreadCount:
              message.senderId === c.id && c.id !== activePartner
                ? (c.unreadCount || 0) + 1
                : c.unreadCount,
          };
        })
      );
    };

    const handleReactionUpdated = ({ message }) => {
      setMessages((prev) => prev.map((m) => (m.id === message.id ? message : m)));
    };

    const handleMessagesRead = ({ readerId }) => {
      if (readerId === selectedPartnerRef.current) {
        setMessages((prev) =>
          prev.map((m) => (m.senderId === user?.id ? { ...m, isRead: true } : m))
        );
      }
    };

    socket.on('chat:new_message', handleNewMessage);
    socket.on('chat:reaction_updated', handleReactionUpdated);
    socket.on('chat:messages_read', handleMessagesRead);

    return () => {
      socket.off('chat:new_message', handleNewMessage);
      socket.off('chat:reaction_updated', handleReactionUpdated);
      socket.off('chat:messages_read', handleMessagesRead);
    };
  }, [socket, user?.id]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview('');
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!selectedPartnerId) return;

    const hasMarket = showMarketForm && marketForm.itemTitle.trim();
    if (!text.trim() && !imageFile && !hasMarket) return;

    setSending(true);
    setError('');
    try {
      const data = await sendDirectMessage({
        receiverId: selectedPartnerId,
        content: text,
        imageFile,
        marketContext: hasMarket ? marketForm : null,
      });

      const sent = data.message;
      setMessages((prev) => [...prev, sent]);
      setText('');
      clearImage();
      setMarketForm({ itemTitle: '', priceText: '', note: '' });
      setShowMarketForm(false);

      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedPartnerId
            ? {
                ...c,
                lastMessage: {
                  id: sent.id,
                  content:
                    sent.content ||
                    (sent.imageUrl ? '[Hình ảnh]' : '[Giao dịch chợ]'),
                  senderId: sent.senderId,
                  createdAt: sent.createdAt,
                },
              }
            : c
        )
      );
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi tin nhắn.');
    } finally {
      setSending(false);
    }
  };

  const handleReactMessage = async (messageId, type) => {
    try {
      const res = await reactToMessage(messageId, type);
      setMessages((prev) => prev.map((m) => (m.id === messageId ? res.message : m)));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể thả cảm xúc tin nhắn.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-[300px_1fr] min-h-[560px]">
        {/* Left: Conversation List */}
        <aside className="border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
          <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50">
            <h1 className="text-sm font-bold text-slate-900">Tin nhắn 1-1</h1>
            <p className="text-[11px] text-slate-500">
              Đang trực tuyến: {onlineUserIds.length} người dùng
            </p>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[260px] md:max-h-[520px]">
            {loadingList ? (
              <p className="p-4 text-xs text-slate-500">Đang tải hội thoại...</p>
            ) : conversations.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">
                Chưa có sinh viên nào khác trong hệ thống để nhắn tin.
              </p>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === selectedPartnerId;
                const isOnline = onlineSet.has(conv.id) || conv.isOnline;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedPartnerId(conv.id)}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <div className="h-9 w-9 rounded-full bg-blue-100 text-blue-700 font-bold text-sm flex items-center justify-center">
                          {conv.fullName?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                        <span
                          className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                            isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {conv.fullName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {conv.lastMessage?.content || conv.studentId || 'Bắt đầu trò chuyện'}
                        </p>
                      </div>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: Active Chat Window */}
        <section className="flex flex-col h-[560px]">
          {!selectedPartnerId ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
              Chọn một sinh viên bên trái để bắt đầu trò chuyện.
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between bg-white">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center">
                    {partner?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {partner?.fullName || 'Đang tải...'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {onlineSet.has(selectedPartnerId) ? (
                        <span className="text-emerald-600 font-semibold">● Đang online</span>
                      ) : (
                        <span>○ Ngoại tuyến</span>
                      )}
                      {partner?.studentId ? ` • ${partner.studentId}` : ''}
                    </p>
                  </div>
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
                {loadingMessages ? (
                  <p className="text-center text-xs text-slate-500 py-6">
                    Đang tải lịch sử tin nhắn...
                  </p>
                ) : messages.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 py-6">
                    Chưa có tin nhắn nào. Hãy gửi lời chào đầu tiên!
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === user?.id;
                    const reactionTotal = Object.values(msg.reactionCounts || {}).reduce(
                      (a, b) => a + b,
                      0
                    );

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                            isMine
                              ? 'bg-blue-600 text-white'
                              : 'bg-white border border-slate-200 text-slate-900'
                          }`}
                        >
                          {msg.marketContext && (
                            <div
                              className={`mb-2 rounded-xl border p-2.5 text-xs ${
                                isMine
                                  ? 'bg-blue-700/60 border-blue-400/50 text-white'
                                  : 'bg-amber-50 border-amber-200 text-amber-900'
                              }`}
                            >
                              <p className="font-bold">
                                🛒 Giao dịch chợ: {msg.marketContext.itemTitle}
                              </p>
                              {msg.marketContext.priceText && (
                                <p>Giá: {msg.marketContext.priceText}</p>
                              )}
                              {msg.marketContext.note && (
                                <p className="opacity-90">{msg.marketContext.note}</p>
                              )}
                            </div>
                          )}

                          {msg.imageUrl && (
                            <img
                              src={resolveMediaUrl(msg.imageUrl)}
                              alt="Ảnh đính kèm"
                              className="mb-2 max-h-56 rounded-xl object-cover"
                            />
                          )}

                          {msg.content && (
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                          )}

                          <div
                            className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${
                              isMine ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          >
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isMine && <span>{msg.isRead ? '• Đã xem' : '• Đã gửi'}</span>}
                          </div>
                        </div>

                        {/* Message Reactions */}
                        <div className="mt-1 flex items-center gap-1">
                          {MSG_REACTIONS.map((r) => {
                            const active = msg.myReaction === r.type;
                            const count = msg.reactionCounts?.[r.type] || 0;
                            return (
                              <button
                                key={r.type}
                                type="button"
                                onClick={() => handleReactMessage(msg.id, r.type)}
                                className={`rounded-full border px-1.5 py-0.5 text-[11px] transition-colors ${
                                  active
                                    ? 'border-blue-400 bg-blue-50'
                                    : 'border-slate-200 bg-white hover:bg-slate-100'
                                }`}
                              >
                                {r.icon}
                                {count > 0 ? ` ${count}` : ''}
                              </button>
                            );
                          })}
                          {reactionTotal > 0 && (
                            <span className="text-[10px] text-slate-400 ml-1">
                              {reactionTotal}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="p-3 border-t border-slate-200 bg-white space-y-2"
              >
                {showMarketForm && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                    <input
                      type="text"
                      placeholder="Tên món đồ chợ *"
                      value={marketForm.itemTitle}
                      onChange={(e) =>
                        setMarketForm((p) => ({ ...p, itemTitle: e.target.value }))
                      }
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Giá (vd: 50,000đ / 5 UC)"
                      value={marketForm.priceText}
                      onChange={(e) =>
                        setMarketForm((p) => ({ ...p, priceText: e.target.value }))
                      }
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Ghi chú giao dịch"
                      value={marketForm.note}
                      onChange={(e) =>
                        setMarketForm((p) => ({ ...p, note: e.target.value }))
                      }
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}

                {imagePreview && (
                  <div className="relative inline-block">
                    <img
                      src={imagePreview}
                      alt="Xem trước"
                      className="h-20 rounded-lg border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={clearImage}
                      className="absolute -top-2 -right-2 rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white"
                    >
                      ×
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                    Ảnh
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowMarketForm((prev) => !prev)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                      showMarketForm
                        ? 'border-amber-400 bg-amber-50 text-amber-800'
                        : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    + Ngữ cảnh chợ
                  </button>
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Nhập tin nhắn..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {sending ? 'Đang gửi...' : 'Gửi'}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
