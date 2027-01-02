import { useEffect, useRef, useState } from 'react';
import {
  clearAiHistory,
  getAiHistory,
  sendAiChat,
} from '../services/aiTutorService';

const QUICK_PROMPTS = [
  'Giải thích định lý Lagrange và cho ví dụ minh họa.',
  'Hướng dẫn cách viết thuật toán tìm kiếm nhị phân bằng C++.',
  'Tóm tắt các bước chuẩn hóa CSDL (1NF, 2NF, 3NF).',
];

export default function AiTutorPage() {
  const [messages, setMessages] = useState([]);
  const [configured, setConfigured] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [isListening, setIsListening] = useState(false);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    getAiHistory()
      .then((data) => {
        setMessages(data.messages || []);
        setConfigured(data.configured ?? true);
      })
      .catch((err) => {
        setError(
          err?.response?.data?.message ||
            'Không thể tải lịch sử Trợ lý AI Học tập.'
        );
      })
      .finally(() => setLoading(false));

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
        prompt: prompt.trim(),
        imageFile,
      });
      setMessages((prev) => [
        ...prev,
        data.userMessage,
        data.assistantMessage,
      ]);
      setPrompt('');
      setImageFile(null);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Không thể gửi câu hỏi tới Trợ lý AI Gemini.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleClearHistory = async () => {
    setError('');
    try {
      await clearAiHistory();
      setMessages([]);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa cuộc trò chuyện.');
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
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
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
          onClick={handleClearHistory}
          disabled={sending || messages.length === 0}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Cuộc trò chuyện mới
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

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.length === 0 ? (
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
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                      isUser
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-800 border border-slate-200'
                    }`}
                  >
                    {msg.hasImage && (
                      <span className="inline-block mb-1.5 rounded bg-blue-500/40 px-2 py-0.5 text-[11px] font-semibold">
                        📷 Đã đính kèm hình ảnh bài toán
                      </span>
                    )}
                    <p>{msg.content}</p>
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
  );
}
