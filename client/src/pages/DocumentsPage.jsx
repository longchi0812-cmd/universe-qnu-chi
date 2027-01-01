import { useEffect, useState } from 'react';
import {
  createSharedDocument,
  deleteSharedDocument,
  fetchSharedDocuments,
} from '../services/documentService';

const DEFAULT_CATEGORIES = [
  'Đề cương',
  'Slide bài giảng',
  'Đề thi mẫu',
  'Tài liệu tham khảo',
];

const INITIAL_FORM = {
  title: '',
  courseCode: '',
  subjectName: '',
  category: 'Đề cương',
  fileUrl: '',
  description: '',
};

const CATEGORY_BADGES = {
  'Đề cương': 'bg-blue-50 text-blue-700 border-blue-200',
  'Slide bài giảng': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Đề thi mẫu': 'bg-amber-50 text-amber-800 border-amber-200',
  'Tài liệu tham khảo': 'bg-purple-50 text-purple-700 border-purple-200',
};

export default function DocumentsPage({ user }) {
  const [documents, setDocuments] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchSharedDocuments({ search, category: categoryFilter })
      .then((data) => {
        if (!active) return;
        setDocuments(data.documents || []);
        if (data.categories?.length) {
          setCategories(data.categories);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.message || 'Không thể tải thư viện tài liệu.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, categoryFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const data = await createSharedDocument(form);
      setDocuments((prev) => [data.document, ...prev]);
      setForm(INITIAL_FORM);
      setShowForm(false);
      setSuccessMsg(data.message || 'Chia sẻ tài liệu thành công!');
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể đăng tải liên kết tài liệu.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    setError('');
    setSuccessMsg('');
    try {
      const data = await deleteSharedDocument(id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      setSuccessMsg(data.message || 'Đã xóa tài liệu.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa tài liệu.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Thư viện tài liệu chia sẻ
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Tra cứu đề cương, slide bài giảng, đề thi mẫu và chia sẻ liên kết tài liệu hữu ích.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            {showForm ? 'Đóng biểu mẫu' : '+ Chia sẻ tài liệu mới'}
          </button>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tiêu đề, mã học phần hoặc tên môn học..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800"
          >
            <option value="ALL">Tất cả phân loại</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {successMsg}
          </div>
        )}

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <input
              type="text"
              placeholder="Tiêu đề tài liệu *"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Mã học phần (vd: IT3080) *"
              value={form.courseCode}
              onChange={(e) => setForm((p) => ({ ...p, courseCode: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Tên môn học *"
              value={form.subjectName}
              onChange={(e) => setForm((p) => ({ ...p, subjectName: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="url"
              placeholder="Liên kết tài liệu (https://...) *"
              value={form.fileUrl}
              onChange={(e) => setForm((p) => ({ ...p, fileUrl: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Mô tả ngắn (tùy chọn)"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Đang đăng tải...' : 'Đăng tải liên kết'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Documents List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải danh sách tài liệu...
        </div>
      ) : documents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có tài liệu nào khớp với tìm kiếm.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map((doc) => {
            const badgeStyle =
              CATEGORY_BADGES[doc.category] || 'bg-slate-100 text-slate-700 border-slate-200';
            const canDelete =
              doc.authorId === user?.id || user?.role === 'ADMIN';

            return (
              <article
                key={doc.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700">
                      {doc.courseCode} • {doc.subjectName}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeStyle}`}
                    >
                      {doc.category}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-slate-900 leading-snug">
                    {doc.title}
                  </h2>

                  {doc.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {doc.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-500">
                    Đăng bởi: <strong>{doc.author?.fullName || 'Sinh viên QNU'}</strong>
                    <div>{new Date(doc.createdAt).toLocaleDateString('vi-VN')}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Xóa
                      </button>
                    )}
                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Mở tài liệu ↗
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
