import { useEffect, useState } from 'react';
import {
  auditCryptoLedger,
  broadcastNotification,
  deleteViolatingPost,
  deleteViolatingSecondhandItem,
  getModerationOverview,
  resolvePostReport,
} from '../services/adminService';

function shortHash(h) {
  if (!h) return 'Chưa có hash (dữ liệu cũ)';
  return `${h.slice(0, 12)}...${h.slice(-10)}`;
}

function formatDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('vi-VN');
}

export default function AdminModerationAuditTab({
  onNotifyError,
  onNotifySuccess,
}) {
  const [moderation, setModeration] = useState(null);
  const [auditData, setAuditData] = useState(null);
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    body: '',
    category: 'Hệ thống',
    linkTab: 'dashboard',
  });

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    try {
      const [modRes, auditRes] = await Promise.all([
        getModerationOverview(),
        auditCryptoLedger(),
      ]);
      setModeration(modRes);
      setAuditData(auditRes);
    } catch (err) {
      onNotifyError(
        err?.response?.data?.message ||
          'Không thể tải dữ liệu kiểm duyệt và kiểm toán.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleResolveReport = async (reportId, status, deletePost = false) => {
    onNotifyError('');
    onNotifySuccess('');
    setBusy(true);
    try {
      const data = await resolvePostReport(reportId, { status, deletePost });
      onNotifySuccess(data.message);
      await loadAll();
    } catch (err) {
      onNotifyError(
        err?.response?.data?.message || 'Không thể xử lý báo cáo.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Xác nhận xóa vĩnh viễn bài viết vi phạm này?')) return;
    onNotifyError('');
    onNotifySuccess('');
    setBusy(true);
    try {
      const data = await deleteViolatingPost(postId);
      onNotifySuccess(data.message);
      await loadAll();
    } catch (err) {
      onNotifyError(err?.response?.data?.message || 'Không thể xóa bài viết.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSecondhand = async (itemId) => {
    if (!window.confirm('Xác nhận xóa vĩnh viễn vật phẩm vi phạm này?')) return;
    onNotifyError('');
    onNotifySuccess('');
    setBusy(true);
    try {
      const data = await deleteViolatingSecondhandItem(itemId);
      onNotifySuccess(data.message);
      await loadAll();
    } catch (err) {
      onNotifyError(err?.response?.data?.message || 'Không thể xóa vật phẩm.');
    } finally {
      setBusy(false);
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    onNotifyError('');
    onNotifySuccess('');
    setBusy(true);
    try {
      const data = await broadcastNotification(broadcastForm);
      onNotifySuccess(data.message);
      setBroadcastForm({
        title: '',
        body: '',
        category: 'Hệ thống',
        linkTab: 'dashboard',
      });
    } catch (err) {
      onNotifyError(
        err?.response?.data?.message || 'Không thể phát thông báo broadcast.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRunAudit = async () => {
    onNotifyError('');
    onNotifySuccess('');
    setBusy(true);
    try {
      const data = await auditCryptoLedger();
      setAuditData(data);
      onNotifySuccess(
        data.chainStatus?.chainValid
          ? 'Kiểm toán hoàn tất: Toàn bộ chuỗi Crypto Ledger SHA-256 hợp lệ!'
          : `Cảnh báo: Phát hiện sai lệch chuỗi tại Block #${data.chainStatus?.brokenAtBlockId}!`
      );
    } catch (err) {
      onNotifyError(
        err?.response?.data?.message || 'Không thể chạy kiểm toán sổ cái.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
        Đang tải dữ liệu kiểm duyệt &amp; kiểm toán...
      </div>
    );
  }

  const chainStatus = auditData?.chainStatus || {};

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleBroadcast}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          noValidate
        >
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Phát thông báo Broadcast toàn hệ thống
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Gửi thông báo tức thì (Socket.IO + Hộp thư + Bảng tin học vụ) tới tất cả tài khoản.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tiêu đề thông báo *
            </label>
            <input
              type="text"
              value={broadcastForm.title}
              onChange={(e) =>
                setBroadcastForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="vd: Bảo trì hệ thống lúc 23:00 hôm nay"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phân loại
              </label>
              <select
                value={broadcastForm.category}
                onChange={(e) =>
                  setBroadcastForm((p) => ({ ...p, category: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Hệ thống">Hệ thống</option>
                <option value="Học vụ">Học vụ</option>
                <option value="Khẩn cấp">Khẩn cấp</option>
                <option value="Sự kiện">Sự kiện</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Trang điều hướng
              </label>
              <select
                value={broadcastForm.linkTab}
                onChange={(e) =>
                  setBroadcastForm((p) => ({ ...p, linkTab: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="dashboard">Tổng quan học vụ</option>
                <option value="feed">Bảng tin</option>
                <option value="tuition">Học phí</option>
                <option value="wallet">Ví xu UC</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nội dung chi tiết *
            </label>
            <textarea
              rows={3}
              value={broadcastForm.body}
              onChange={(e) =>
                setBroadcastForm((p) => ({ ...p, body: e.target.value }))
              }
              placeholder="Nhập nội dung thông báo gửi toàn trường..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? 'Đang gửi...' : '📢 Phát thông báo toàn hệ thống'}
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Kiểm toán Sổ cái Crypto Ledger (SHA-256)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Xác thực liên kết <code>previousHash → hash</code> toàn bộ giao dịch ví UC.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleRunAudit}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              🔍 Chạy kiểm toán
            </button>
          </div>

          <div
            className={`rounded-xl border p-4 text-sm ${
              chainStatus.chainValid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            <p className="font-bold">
              {chainStatus.chainValid
                ? '✓ Chuỗi Crypto Ledger toàn vẹn 100%'
                : `✕ Phát hiện chuỗi bị gãy tại Block #${chainStatus.brokenAtBlockId}`}
            </p>
            <p className="text-xs mt-1">
              Tổng số block: <strong>{chainStatus.totalBlocks ?? 0}</strong> • Số block có mã băm SHA-256:{' '}
              <strong>{chainStatus.hashedBlocks ?? 0}</strong>
            </p>
          </div>

          <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
            {(auditData?.blocks || []).slice(0, 12).map((b) => (
              <div
                key={b.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-1"
              >
                <div className="flex justify-between font-semibold">
                  <span>
                    Block #{b.id} • {b.type} ({b.user?.fullName})
                  </span>
                  <span className={b.amountUc >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                    {b.amountUc >= 0 ? `+${b.amountUc}` : b.amountUc} UC
                  </span>
                </div>
                <p className="font-mono text-[11px] text-slate-500">
                  Prev: {shortHash(b.previousHash)} | Hash: {shortHash(b.hash)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Xử lý báo cáo vi phạm ({moderation?.reports?.length ?? 0})
        </h2>

        {!moderation?.reports?.length ? (
          <p className="text-xs text-slate-500">Chưa có báo cáo vi phạm nào.</p>
        ) : (
          <div className="space-y-3">
            {moderation.reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        rep.status === 'PENDING'
                          ? 'bg-amber-100 text-amber-800'
                          : rep.status === 'RESOLVED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {rep.status}
                    </span>
                    <span className="text-xs text-slate-500">
                      Báo cáo bởi <strong>{rep.reporter?.fullName}</strong> •{' '}
                      {formatDateTime(rep.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-rose-700">
                    Lý do: {rep.reason}
                  </p>
                  <p className="text-xs text-slate-700">
                    Bài viết của <strong>{rep.post?.author?.fullName}</strong>:{' '}
                    "{rep.post?.content}"
                  </p>
                </div>

                {rep.status === 'PENDING' && (
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResolveReport(rep.id, 'RESOLVED', true)}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      RESOLVED &amp; Xóa bài
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResolveReport(rep.id, 'RESOLVED', false)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      RESOLVED
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResolveReport(rep.id, 'REJECTED', false)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      REJECTED
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Kiểm duyệt bài viết gần đây ({moderation?.recentPosts?.length ?? 0})
          </h3>
          {!moderation?.recentPosts?.length ? (
            <p className="text-xs text-slate-500">Chưa có bài viết nào.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {moderation.recentPosts.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-slate-200 p-3 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {p.author?.fullName} • {formatDateTime(p.createdAt)}
                    </p>
                    <p className="text-slate-700 line-clamp-2 mt-0.5">{p.content}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeletePost(p.id)}
                    className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-red-600 font-semibold hover:bg-red-100 shrink-0"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Kiểm duyệt vật phẩm đồ cũ ({moderation?.recentSecondhand?.length ?? 0})
          </h3>
          {!moderation?.recentSecondhand?.length ? (
            <p className="text-xs text-slate-500">Chưa có vật phẩm nào.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {moderation.recentSecondhand.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 p-3 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {item.title} ({item.priceUc} UC)
                    </p>
                    <p className="text-slate-500">
                      Người đăng: {item.seller?.fullName} • {item.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteSecondhand(item.id)}
                    className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-red-600 font-semibold hover:bg-red-100 shrink-0"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
