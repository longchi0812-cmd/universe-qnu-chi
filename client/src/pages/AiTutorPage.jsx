import { useEffect, useRef, useState } from 'react';
import {
  deleteAiSession,
  getAiSessionMessages,
  getAiSessions,
  sendAiChat,
} from '../services/aiTutorService';

const QUICK_PROMPTS = [
  'Giải thích định lý Lagrange và cho ví dụ minh họa.',
  'Hướng dẫn cách viết thuật toán tìm kiếm nhị phân bằng C++.',
  'Tóm tắt các bước chuẩn hóa CSDL (1NF, 2NF, 3NF).',
];

function cleanInlineLatex(text) {
  return text
    .replace(/\$\$([\s\S]+?)\$\$/g, '$1')
    .replace(/\$\\rightarrow\$/g, '→')
    .replace(/\$\\leftarrow\$/g, '←')
    .replace(/\$\\leftrightarrow\$/g, '↔')
    .replace(/\\rightarrow/g, '→')
    .replace(/\\leftarrow/g, '←')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\log/g, 'log')
    .replace(/\$([^$]+)\$/g, '$1');
}

function renderInlineSegments(text) {
  const cleaned = cleanInlineLatex(text);
  const tokens = cleaned.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[12px] text-slate-900"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return token;
  });
}

function FormattedAiMessage({ content }) {
  if (!content) return null;
  const blocks = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 leading-relaxed">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_+-]*\r?\n/, '');
          return (
            <pre
              key={bIdx}
              className="overflow-x-auto rounded-xl bg-slate-900 p-3 font-mono text-xs text-slate-100"
            >
              <code>{inner}</code>
            </pre>
          );
        }

        const lines = block.split(/\r?\n/);
        return (
          <div key={bIdx} className="space-y-1">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              if (/^-{3,}$/.test(trimmed)) {
                return <hr key={lIdx} className="my-2 border-slate-300" />;
              }
              const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
              if (headingMatch) {
                return (
                  <p key={lIdx} className="pt-1 font-bold text-slate-900 text-sm">
                    {renderInlineSegments(headingMatch[2])}
                  </p>
                );
              }
              const bulletMatch = line.match(/^(\s*)[*-]\s+(.*)$/);
              if (bulletMatch) {
                const indent = bulletMatch[1].length >= 2 ? 'pl-6' : 'pl-3';
                return (
                  <div key={lIdx} className={`flex gap-2 ${indent}`}>
                    <span className="text-slate-500">•</span>
                    <span className="flex-1">{renderInlineSegments(bulletMatch[2])}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInlineSegments(trimmed)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

function formatShortDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AiTutorPage() {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [configured, setConfigured] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [isListening, setIsListening] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);

  const loadSessions = async (selectFirst = false) => {
    try {
      const data = await getAiSessions();
      const list = data.sessions || [];
      setSessions(list);
      setConfigured(data.configured ?? true);

      if (selectFirst && list.length > 0) {
        const firstId = list[0].id;
        setActiveSessionId(firstId);
        const detail = await getAiSessionMessages(firstId);
        setMessages(detail.messages || []);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Không thể tải lịch sử đoạn chat Trợ lý AI.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions(true);

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview('');
      return undefined;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const handleSelectSession = async (sessionId) => {
    if (sessionId === activeSessionId) return;
    setError('');
    setActiveSessionId(sessionId);
    setLoadingMessages(true);
    try {
      const detail = await getAiSessionMessages(sessionId);
      setMessages(detail.messages || []);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tải nội dung đoạn chat.'
      );
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleNewChat = () => {
    setError('');
    setActiveSessionId(null);
    setMessages([]);
    setPrompt('');
    setImageFile(null);
  };

  const handleDeleteSession = async (e, sessionId) => {
    e.stopPropagation();
    setError('');
    try {
      await deleteAiSession(sessionId);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          await handleSelectSession(remaining[0].id);
        } else {
          handleNewChat();
        }
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa đoạn chat.');
    }
  };

  const handleSelectImage = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Ảnh bài toán không được vượt quá 5MB.');
      return;
    }
    setError('');
    setImageFile(file);
  };

  const handleToggleVoice = () => {
    setError('');
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        'Trình duyệt của bạn chưa hỗ trợ nhập liệu giọng nói (nên dùng Chrome hoặc Edge).'
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'vi-VN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };

    recognition.onerror = () => {
      setError('Không nhận diện được giọng nói. Vui lòng kiểm tra micro.');
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleSend = async (e) => {
    e.preventDefault();
    setError('');

    if (!prompt.trim() && !imageFile) {
      setError('Vui lòng nhập câu hỏi hoặc đính kèm ảnh bài toán.');
      return;
    }

    setSending(true);
    try {
      const data = await sendAiChat({
        sessionId: activeSessionId,
        prompt: prompt.trim(),
        imageFile,
      });

      setMessages((prev) => [
        ...prev,
        data.userMessage,
        data.assistantMessage,
      ]);

      if (data.session) {
        setActiveSessionId(data.session.id);
      }

      setPrompt('');
      setImageFile(null);
      await loadSessions(false);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Không thể gửi câu hỏi tới Trợ lý AI Gemini.'
      );
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang tải Trợ lý AI Học tập...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Trợ lý AI Học tập (Gemini)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Hỏi đáp kiến thức, giải bài tập qua chat, phân tích ảnh bài toán (Vision) và nhập giọng nói.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNewChat}
          disabled={sending}
          className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          + Đoạn chat mới
        </button>
      </div>

      {!configured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Chưa phát hiện <code>GEMINI_API_KEY</code> trong <code>server/.env</code>. Hãy thêm API key để bắt đầu trò chuyện với Gemini.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <aside className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col h-[240px] lg:h-[560px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Lịch sử đoạn chat
            </h2>
            <span className="text-[11px] text-slate-400">
              {sessions.length} phiên
            </span>
          </div>

          <div className="flex-1 overflow-y-auto mt-2 space-y-1.5 pr-1">
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                Chưa có đoạn chat nào.
              </p>
            ) : (
              sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                return (
                  <div
                    key={session.id}
                    onClick={() => handleSelectSession(session.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && handleSelectSession(session.id)
                    }
                    className={`group rounded-xl p-2.5 cursor-pointer border transition-colors ${
                      isActive
                        ? 'bg-blue-50 border-blue-200'
                        : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-xs font-semibold line-clamp-2 ${
                          isActive ? 'text-blue-800' : 'text-slate-800'
                        }`}
                      >
                        {session.title}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSession(e, session.id)}
                        title="Xóa đoạn chat"
                        className="text-[11px] text-slate-400 hover:text-red-600 px-1 shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {formatShortDate(session.updatedAt)}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[560px]">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {loadingMessages ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Đang tải nội dung đoạn chat...
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
                <div className="max-w-md space-y-1">
                  <p className="text-sm font-semibold text-slate-800">
                    Xin chào! Bạn cần giải bài tập hoặc ôn thi môn nào hôm nay?
                  </p>
                  <p className="text-xs text-slate-500">
                    Bạn có thể gõ câu hỏi, bấm Micro để nói tiếng Việt hoặc tải ảnh chụp đề bài lên để AI giải chi tiết.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setPrompt(q)}
                      className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-blue-600 text-white whitespace-pre-wrap'
                          : 'bg-slate-100 text-slate-800 border border-slate-200'
                      }`}
                    >
                      {msg.hasImage && (
                        <span className="inline-block mb-1.5 rounded bg-blue-500/40 px-2 py-0.5 text-[11px] font-semibold">
                          📷 Đã đính kèm hình ảnh bài toán
                        </span>
                      )}
                      {isUser ? (
                        <p>{msg.content}</p>
                      ) : (
                        <FormattedAiMessage content={msg.content} />
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-slate-100 border border-slate-200 px-4 py-3 text-xs text-slate-500">
                  Gemini AI đang phân tích và giải bài...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="border-t border-slate-200 p-3 sm:p-4 space-y-2.5 bg-slate-50/70 rounded-b-2xl"
          >
            {imagePreview && (
              <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-2">
                <img
                  src={imagePreview}
                  alt="Ảnh bài toán"
                  className="h-14 w-14 rounded-lg object-cover border border-slate-200"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-800 truncate">
                    {imageFile?.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Ảnh bài toán sẵn sàng gửi lên Gemini Vision
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImageFile(null)}
                  className="text-xs font-semibold text-red-600 hover:text-red-700 px-2 py-1"
                >
                  Xóa ảnh
                </button>
              </div>
            )}

            <div className="flex flex-wrap sm:flex-nowrap items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleSelectImage}
                className="hidden"
              />
              <button
                type="button"
                disabled={sending}
                onClick={() => fileInputRef.current?.click()}
                title="Đính kèm ảnh bài toán (Vision)"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                📷 Ảnh bài toán
              </button>

              <button
                type="button"
                disabled={sending}
                onClick={handleToggleVoice}
                title="Nhập liệu bằng giọng nói"
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  isListening
                    ? 'border-red-500 bg-red-50 text-red-700 animate-pulse'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isListening ? '⏹ Đang nghe...' : '🎤 Giọng nói'}
              </button>

              <textarea
                rows={1}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Nhập câu hỏi hoặc yêu cầu giải bài tập..."
                className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none resize-none"
              />

              <button
                type="submit"
                disabled={sending}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {sending ? 'Đang gửi...' : 'Gửi'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
