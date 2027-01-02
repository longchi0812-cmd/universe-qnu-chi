import { useEffect, useState } from 'react';
import {
  buyQuizDeck,
  createQuizDeck,
  getQuizAttemptDetail,
  getQuizForTaking,
  getQuizOverview,
  submitQuizAttempt,
} from '../services/quizService';

const EMPTY_QUESTION = () => ({
  content: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctOption: 'A',
  explanation: '',
});

function formatDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('vi-VN');
}

function formatDuration(sec) {
  const s = Number(sec) || 0;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}p ${rem}s`;
}

export default function QuizPage({ onBalanceUpdated }) {
  const [subTab, setSubTab] = useState('market'); // market | create | history | take | result
  const [overview, setOverview] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  const [deckForm, setDeckForm] = useState({
    title: '',
    subject: '',
    description: '',
    priceUc: '0',
    questions: [EMPTY_QUESTION()],
  });

  const [activeDeck, setActiveDeck] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [resultData, setResultData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadOverview = async (q = searchQuery, subject = subjectFilter) => {
    try {
      const data = await getQuizOverview({
        ...(q ? { q } : {}),
        ...(subject ? { subject } : {}),
      });
      setOverview(data);
      if (onBalanceUpdated && data.ucBalance !== undefined) {
        onBalanceUpdated(data.ucBalance);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tải dữ liệu ngân hàng Quiz.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview('', '');
  }, []);

  useEffect(() => {
    if (subTab !== 'take') return undefined;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [subTab]);

  const handleSearch = (e) => {
    e.preventDefault();
    setError('');
    loadOverview(searchQuery, subjectFilter);
  };

  const handleBuyDeck = async (deckId) => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await buyQuizDeck(deckId);
      setSuccess(data.message);
      await loadOverview();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể mua bộ đề.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartQuiz = async (deckId) => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await getQuizForTaking(deckId);
      setActiveDeck(data.deck);
      setSelectedAnswers({});
      setElapsedSeconds(0);
      setSubTab('take');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể mở đề thi.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitQuiz = async (e) => {
    e.preventDefault();
    if (!activeDeck) return;
    setError('');
    setBusy(true);
    try {
      const data = await submitQuizAttempt(activeDeck.id, {
        answers: selectedAnswers,
        durationSeconds: elapsedSeconds,
      });
      setResultData(data);
      setSuccess(data.message);
      setSubTab('result');
      await loadOverview();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể nộp bài thi.');
    } finally {
      setBusy(false);
    }
  };

  const handleViewAttemptDetail = async (attemptId) => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await getQuizAttemptDetail(attemptId);
      setResultData(data);
      setSubTab('result');
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tải chi tiết bài thi.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleQuestionChange = (idx, field, value) => {
    setDeckForm((prev) => {
      const nextQuestions = [...prev.questions];
      nextQuestions[idx] = { ...nextQuestions[idx], [field]: value };
      return { ...prev, questions: nextQuestions };
    });
  };

  const handleCreateDeck = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await createQuizDeck({
        title: deckForm.title,
        subject: deckForm.subject,
        description: deckForm.description,
        priceUc: Number(deckForm.priceUc || 0),
        questions: deckForm.questions,
      });
      setSuccess(data.message);
      setDeckForm({
        title: '',
        subject: '',
        description: '',
        priceUc: '0',
        questions: [EMPTY_QUESTION()],
      });
      setSubTab('market');
      await loadOverview();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tạo bộ đề mới.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang tải Ngân hàng câu hỏi & Thi thử Quiz...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Ngân hàng câu hỏi & Thi thử Quiz
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tạo bộ đề trắc nghiệm, làm bài thi thử chấm điểm tự động và mua bán bộ đề trên chợ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-700">
            Ví: {(overview?.ucBalance ?? 0).toLocaleString('vi-VN')} UC
          </span>
          {[
            { id: 'market', label: 'Chợ bộ đề' },
            { id: 'create', label: '+ Tạo bộ đề' },
            { id: 'history', label: `Lịch sử thi (${overview?.attempts?.length || 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSubTab(tab.id);
                setError('');
                setSuccess('');
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                subTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {success}
        </div>
      )}

      {subTab === 'market' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSearch}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-3"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên bộ đề hoặc môn học..."
              className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <select
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                loadOverview(searchQuery, e.target.value);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Tất cả môn học</option>
              {(overview?.subjects || []).map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900"
            >
              Tìm kiếm
            </button>
          </form>

          {!overview?.decks?.length ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              Chưa có bộ đề nào trên chợ. Hãy bấm <strong>+ Tạo bộ đề</strong> để đóng góp bộ đề đầu tiên!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {overview.decks.map((deck) => (
                <div
                  key={deck.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                        {deck.subject}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          deck.priceUc === 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {deck.priceUc === 0 ? 'Miễn phí' : `${deck.priceUc} UC`}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900">
                      {deck.title}
                    </h2>
                    {deck.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {deck.description}
                      </p>
                    )}

                    <div className="text-[11px] text-slate-500 space-y-0.5 pt-1">
                      <p>Tác giả: {deck.author?.fullName}</p>
                      <p>
                        {deck.questionCount} câu hỏi • {deck.attemptCount} lượt thi
                      </p>
                    </div>
                  </div>

                  <div>
                    {deck.canTake ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStartQuiz(deck.id)}
                        className="w-full rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        {deck.isOwner
                          ? 'Làm bài (Của bạn)'
                          : deck.isPurchased
                          ? 'Làm bài (Đã mua)'
                          : 'Làm bài miễn phí'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleBuyDeck(deck.id)}
                        className="w-full rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
                      >
                        Mua bộ đề ({deck.priceUc} UC)
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'create' && (
        <form
          onSubmit={handleCreateDeck}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5"
          noValidate
        >
          <h2 className="text-base font-bold text-slate-900">
            Tạo bộ câu hỏi trắc nghiệm mới
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tiêu đề bộ đề <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={deckForm.title}
                onChange={(e) =>
                  setDeckForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="vd: Ôn thi giữa kỳ CSDL"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Môn học <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={deckForm.subject}
                onChange={(e) =>
                  setDeckForm((p) => ({ ...p, subject: e.target.value }))
                }
                placeholder="vd: Cơ sở dữ liệu"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Giá bán trên chợ (xu UC, 0 = miễn phí)
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                value={deckForm.priceUc}
                onChange={(e) =>
                  setDeckForm((p) => ({ ...p, priceUc: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mô tả ngắn (tùy chọn)
            </label>
            <input
              type="text"
              value={deckForm.description}
              onChange={(e) =>
                setDeckForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="Gồm các câu hỏi trọng tâm chương 1 - 4..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">
                Danh sách câu hỏi ({deckForm.questions.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDeckForm((p) => ({
                    ...p,
                    questions: [...p.questions, EMPTY_QUESTION()],
                  }))
                }
                className="rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
              >
                + Thêm câu hỏi
              </button>
            </div>

            {deckForm.questions.map((q, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Câu hỏi #{idx + 1}
                  </span>
                  {deckForm.questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDeckForm((p) => ({
                          ...p,
                          questions: p.questions.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-xs font-semibold text-red-600 hover:text-red-700"
                    >
                      Xóa câu
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={q.content}
                  onChange={(e) =>
                    handleQuestionChange(idx, 'content', e.target.value)
                  }
                  placeholder="Nhập nội dung câu hỏi..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {['A', 'B', 'C', 'D'].map((opt) => (
                    <input
                      key={opt}
                      type="text"
                      value={q[`option${opt}`]}
                      onChange={(e) =>
                        handleQuestionChange(idx, `option${opt}`, e.target.value)
                      }
                      placeholder={`Đáp án ${opt}`}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Đáp án đúng
                    </label>
                    <select
                      value={q.correctOption}
                      onChange={(e) =>
                        handleQuestionChange(idx, 'correctOption', e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {['A', 'B', 'C', 'D'].map((opt) => (
                        <option key={opt} value={opt}>
                          Đáp án {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Giải thích đáp án (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={q.explanation}
                      onChange={(e) =>
                        handleQuestionChange(idx, 'explanation', e.target.value)
                      }
                      placeholder="Giải thích ngắn vì sao đáp án này đúng..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? 'Đang lưu bộ đề...' : 'Đăng bộ đề'}
          </button>
        </form>
      )}

      {subTab === 'take' && activeDeck && (
        <form
          onSubmit={handleSubmitQuiz}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {activeDeck.title}
              </h2>
              <p className="text-xs text-slate-500">
                {activeDeck.subject} • {activeDeck.questions.length} câu hỏi
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
                Thời gian: {formatDuration(elapsedSeconds)}
              </span>
              <button
                type="button"
                onClick={() => setSubTab('market')}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Thoát
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {activeDeck.questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 p-4 space-y-2.5"
              >
                <p className="text-sm font-semibold text-slate-900">
                  Câu {idx + 1}: {q.content}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {['A', 'B', 'C', 'D'].map((opt) => {
                    const checked = selectedAnswers[q.id] === opt;
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
                          checked
                            ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={checked}
                          onChange={() =>
                            setSelectedAnswers((prev) => ({
                              ...prev,
                              [q.id]: opt,
                            }))
                          }
                          className="accent-blue-600"
                        />
                        <span>
                          <strong>{opt}.</strong> {q[`option${opt}`]}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full sm:w-auto rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? 'Đang chấm điểm...' : 'Nộp bài & Chấm điểm'}
          </button>
        </form>
      )}

      {subTab === 'result' && resultData && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Kết quả: {resultData.attempt?.deck?.title}
              </h2>
              <p className="text-xs text-slate-500">
                Làm lúc {formatDateTime(resultData.attempt?.createdAt)} • Thời gian:{' '}
                {formatDuration(resultData.attempt?.durationSeconds)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2 text-center">
                <span className="block text-xl font-bold text-blue-700">
                  {resultData.attempt?.score10}/10
                </span>
                <span className="text-[11px] text-blue-600">
                  Đúng {resultData.attempt?.correctCount}/
                  {resultData.attempt?.totalCount} câu
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('market')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Về chợ bộ đề
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {(resultData.details || []).map((item, idx) => (
              <div
                key={item.questionId || idx}
                className={`rounded-xl border p-4 space-y-2 ${
                  item.isCorrect
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-rose-200 bg-rose-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">
                    Câu {idx + 1}: {item.content}
                  </p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${
                      item.isCorrect
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {item.isCorrect ? 'Đúng' : 'Sai'}
                  </span>
                </div>

                <div className="text-xs text-slate-700 space-y-0.5">
                  <p>
                    Bạn chọn:{' '}
                    <strong>
                      {item.selectedOption
                        ? `${item.selectedOption}. ${item[`option${item.selectedOption}`]}`
                        : 'Chưa chọn'}
                    </strong>
                  </p>
                  <p className="text-emerald-700">
                    Đáp án đúng:{' '}
                    <strong>
                      {item.correctOption}. {item[`option${item.correctOption}`]}
                    </strong>
                  </p>
                  {item.explanation && (
                    <p className="text-slate-600 pt-1">
                      Giải thích: {item.explanation}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">
            Lịch sử làm bài kiểm tra
          </h2>
          {!overview?.attempts?.length ? (
            <p className="text-sm text-slate-500">Bạn chưa hoàn thành bài thi nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3">Bộ đề</th>
                    <th className="py-2 pr-3">Số câu đúng</th>
                    <th className="py-2 pr-3">Điểm (Hệ 10)</th>
                    <th className="py-2 pr-3">Thời gian</th>
                    <th className="py-2 pr-3">Ngày nộp</th>
                    <th className="py-2">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview.attempts.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {a.deck?.title}
                        <span className="block text-[11px] text-slate-400">
                          {a.deck?.subject}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        {a.correctCount}/{a.totalCount}
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-blue-600">
                        {a.score10}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {formatDuration(a.durationSeconds)}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-500">
                        {formatDateTime(a.createdAt)}
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleViewAttemptDetail(a.id)}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          Xem đáp án
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
