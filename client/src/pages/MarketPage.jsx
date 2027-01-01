import { useEffect, useState } from 'react';
import {
  confirmMarketHandover,
  createMarketDocument,
  fetchMarketOverview,
  purchaseMarketDocument,
} from '../services/marketService';
import { resolveMediaUrl } from '../services/postService';

const INITIAL_FORM = {
  type: 'SELL',
  title: '',
  courseCode: '',
  priceUc: '20',
  description: '',
};

export default function MarketPage({ user, onBalanceUpdated }) {
  const [ucBalance, setUcBalance] = useState(user?.ucBalance ?? 0);
  const [documents, setDocuments] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [pdfFile, setPdfFile] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const syncOverview = (data) => {
    setDocuments(data.documents || []);
    setMyOrders(data.myOrders || []);
    if (typeof data.ucBalance === 'number') {
      setUcBalance(data.ucBalance);
      if (onBalanceUpdated) onBalanceUpdated(data.ucBalance);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchMarketOverview({ type: typeFilter, search })
      .then((data) => {
        if (!active) return;
        syncOverview(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải dữ liệu chợ tài liệu.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [typeFilter, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await createMarketDocument({ ...form, pdfFile });
      setDocuments((prev) => [res.document, ...prev]);
      setForm(INITIAL_FORM);
      setPdfFile(null);
      setShowForm(false);
      setSuccessMsg(res.message || 'Đăng tin thành công!');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đăng tin chợ tài liệu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePurchase = async (docId) => {
    setBusyId(docId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await purchaseMarketDocument(docId);
      syncOverview(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể mua tài liệu.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmHandover = async (orderId) => {
    setBusyId(orderId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await confirmMarketHandover(orderId);
      syncOverview(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xác nhận bàn giao.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Header & Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Chợ Tài liệu học tập</h1>
            <p className="text-sm text-slate-600 mt-1">
              Đăng bán tài liệu PDF (xem trước 2 trang đầu), đăng yêu cầu tìm tài liệu và giao dịch bằng ví UC.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-right">
              <p className="text-[11px] font-medium text-amber-800">Số dư ví UC</p>
              <p className="text-sm font-bold text-amber-700">{ucBalance} UC</p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {showForm ? 'Đóng biểu mẫu' : '+ Đăng tin bán / tìm tài liệu'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên tài liệu, mã học phần..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800"
          >
            <option value="ALL">Tất cả tin (SELL &amp; BOUNTY)</option>
            <option value="SELL">Đăng bán tài liệu (SELL)</option>
            <option value="BOUNTY">Tìm tài liệu / Treo thưởng (BOUNTY)</option>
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
            onSubmit={handleCreate}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <select
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              <option value="SELL">SELL — Đăng bán tài liệu PDF</option>
              <option value="BOUNTY">BOUNTY — Đăng yêu cầu tìm tài liệu</option>
            </select>
            <input
              type="number"
              min={1}
              placeholder="Giá / Mức thưởng (UC) *"
              value={form.priceUc}
              onChange={(e) => setForm((p) => ({ ...p, priceUc: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Tiêu đề tài liệu / yêu cầu *"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Mã học phần (vd: IT3080) *"
              value={form.courseCode}
              onChange={(e) => setForm((p) => ({ ...p, courseCode: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Mô tả chi tiết tài liệu hoặc yêu cầu..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {form.type === 'SELL' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tệp PDF tài liệu (hệ thống tự cắt 2 trang đầu làm bản xem trước): *
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:font-semibold file:text-blue-700"
                />
              </div>
            )}
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Đang xử lý...' : 'Đăng lên chợ'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* My Orders & Two-way Handover */}
      {myOrders.length > 0 && (
        <div className="bg-white rounded-2xl border border-blue-200 shadow-sm p-5 space-y-3">
          <h2 className="text-sm font-bold text-blue-900">
            Giao dịch của tôi &amp; Xác nhận bàn giao 2 phía ({myOrders.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myOrders.map((order) => {
              const isBuyer = order.buyerId === user?.id;
              const myConfirmed = isBuyer ? order.buyerConfirmed : order.sellerConfirmed;
              const isCompleted = order.status === 'COMPLETED';

              return (
                <div
                  key={order.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-blue-700">
                      {isBuyer ? 'Đơn mua' : 'Đơn bán'} • {order.amountUc} UC
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isCompleted
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isCompleted ? 'Hoàn tất' : 'Đang giữ tạm (Escrow)'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{order.document?.title}</p>
                  <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                    <span>Người mua xác nhận: {order.buyerConfirmed ? '✓' : 'Chờ'}</span>
                    <span>Người bán xác nhận: {order.sellerConfirmed ? '✓' : 'Chờ'}</span>
                  </div>
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    {!isCompleted && !myConfirmed && (
                      <button
                        type="button"
                        onClick={() => handleConfirmHandover(order.id)}
                        disabled={busyId === order.id}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {busyId === order.id ? 'Đang xác nhận...' : 'Xác nhận đã bàn giao'}
                      </button>
                    )}
                    {isCompleted && order.document?.fileUrl && (
                      <a
                        href={resolveMediaUrl(order.document.fileUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        Tải bản PDF đầy đủ ↗
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Market Listings */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải danh sách chợ tài liệu...
        </div>
      ) : documents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có tin đăng nào trên chợ tài liệu. Hãy là người đầu tiên đăng bán hoặc tìm tài liệu!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documents.map((doc) => {
            const isMine = doc.authorId === user?.id;
            const isSell = doc.type === 'SELL';
            return (
              <article
                key={doc.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        isSell
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-purple-50 text-purple-700 border-purple-200'
                      }`}
                    >
                      {isSell ? 'ĐĂNG BÁN (SELL)' : 'TÌM TÀI LIỆU (BOUNTY)'}
                    </span>
                    <span className="text-sm font-bold text-amber-600">{doc.priceUc} UC</span>
                  </div>
                  <p className="font-mono text-xs font-semibold text-slate-500">
                    {doc.courseCode}
                  </p>
                  <h2 className="text-base font-bold text-slate-900">{doc.title}</h2>
                  {doc.description && (
                    <p className="text-xs text-slate-600">{doc.description}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    Đăng bởi: <strong>{doc.author?.fullName || 'Sinh viên QNU'}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    {doc.previewUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Xem trước PDF
                      </button>
                    )}
                    {isSell && !isMine && (
                      <button
                        type="button"
                        onClick={() => handlePurchase(doc.id)}
                        disabled={busyId === doc.id}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        {busyId === doc.id ? 'Đang mua...' : `Mua (${doc.priceUc} UC)`}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* PDF Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Xem trước PDF (tối đa 2 trang đầu): {previewDoc.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Đóng
              </button>
            </div>
            <iframe
              title={previewDoc.title}
              src={resolveMediaUrl(previewDoc.previewUrl)}
              className="w-full h-[70vh] bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
}
