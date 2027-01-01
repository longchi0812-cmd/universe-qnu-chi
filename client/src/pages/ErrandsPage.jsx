import { useEffect, useState } from 'react';
import {
  acceptErrandOrder,
  completeErrandOrder,
  createErrandOrder,
  fetchErrandsOverview,
  requestCancelErrand,
  resolveCancelErrand,
} from '../services/errandService';

const STATUS_META = {
  OPEN: { label: 'Đang chờ runner', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  IN_PROGRESS: { label: 'Đang thực hiện', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  CANCEL_REQUESTED: { label: 'Đang xin hủy', className: 'bg-orange-50 text-orange-700 border-orange-200' },
  COMPLETED: { label: 'Hoàn tất & Đã giải ngân', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CANCELLED: { label: 'Đã hủy & Hoàn UC', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const INITIAL_FORM = {
  category: 'Mua đồ',
  title: '',
  pickupLocation: '',
  dropoffLocation: '',
  description: '',
  feeUc: '10',
  tipUc: '0',
};

export default function ErrandsPage({ user, onBalanceUpdated }) {
  const [ucBalance, setUcBalance] = useState(user?.ucBalance ?? 0);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState(['Mua đồ', 'In ấn', 'Lấy hàng', 'Khác']);
  const [filter, setFilter] = useState('ALL');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const [cancelTargetId, setCancelTargetId] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const syncData = (data) => {
    setOrders(data.orders || []);
    if (data.categories?.length) setCategories(data.categories);
    if (typeof data.ucBalance === 'number') {
      setUcBalance(data.ucBalance);
      if (onBalanceUpdated) onBalanceUpdated(data.ucBalance);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchErrandsOverview(filter)
      .then((data) => {
        if (!active) return;
        syncData(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải danh sách nhờ đi hộ.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await createErrandOrder({
        ...form,
        feeUc: Number(form.feeUc),
        tipUc: Number(form.tipUc || 0),
      });
      syncData(res);
      setForm(INITIAL_FORM);
      setShowForm(false);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tạo yêu cầu nhờ đi hộ.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = async (orderId) => {
    setBusyId(orderId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await acceptErrandOrder(orderId);
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể nhận đơn.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestCancel = async (orderId) => {
    setBusyId(orderId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await requestCancelErrand(orderId, cancelReason);
      syncData(res);
      setCancelTargetId(null);
      setCancelReason('');
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi yêu cầu hủy.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveCancel = async (orderId, approve) => {
    setBusyId(orderId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await resolveCancelErrand(orderId, approve);
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xử lý yêu cầu hủy.');
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async (orderId) => {
    setBusyId(orderId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await completeErrandOrder(orderId);
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể hoàn tất đơn hàng.');
    } finally {
      setBusyId(null);
    }
  };

  const previewTotalUc = Number(form.feeUc || 0) + Number(form.tipUc || 0);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Dịch vụ Nhờ đi hộ / Chạy vặt
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Đăng nhờ mua đồ, in ấn, lấy hàng với phí công + tip tạm khóa UC; hỗ trợ nhận đơn, xin hủy có lý do và giải ngân.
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
              {showForm ? 'Đóng biểu mẫu' : '+ Đăng nhờ đi hộ'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { key: 'ALL', label: 'Tất cả đơn' },
            { key: 'OPEN', label: 'Đang chờ runner' },
            { key: 'MY_JOBS', label: 'Đơn của tôi' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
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
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Tiêu đề công việc (vd: In tài liệu 30 trang) *"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Điểm lấy / mua (vd: Tiệm photo cổng QNU) *"
              value={form.pickupLocation}
              onChange={(e) => setForm((p) => ({ ...p, pickupLocation: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Điểm giao (vd: Phòng A2.301) *"
              value={form.dropoffLocation}
              onChange={(e) => setForm((p) => ({ ...p, dropoffLocation: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Phí công (UC) *
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.feeUc}
                  onChange={(e) => setForm((p) => ({ ...p, feeUc: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex-1">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Tiền tip thêm (UC)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.tipUc}
                  onChange={(e) => setForm((p) => ({ ...p, tipUc: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <input
              type="text"
              placeholder="Ghi chú thêm (tùy chọn)"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm self-end"
            />
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-600">
                Tổng xu tạm khóa: <strong className="text-amber-700">{previewTotalUc} UC</strong>
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Đang tạo đơn...' : `Đăng đơn (Khóa ${previewTotalUc} UC)`}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Errand Orders List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải danh sách đơn nhờ đi hộ...
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có đơn nhờ đi hộ nào phù hợp.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const statusInfo = STATUS_META[order.status] || STATUS_META.OPEN;
            const isRequester = order.requesterId === user?.id;
            const isRunner = order.runnerId === user?.id;
            const isBusy = busyId === order.id;

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {order.category}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-amber-600">
                    {order.totalUc} UC (Phí {order.feeUc} + Tip {order.tipUc})
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-bold text-slate-900">{order.title}</h2>
                  {order.description && (
                    <p className="text-xs text-slate-600 mt-1">{order.description}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <p>
                    Điểm lấy: <strong className="text-slate-900">{order.pickupLocation}</strong>
                  </p>
                  <p>
                    Điểm giao: <strong className="text-slate-900">{order.dropoffLocation}</strong>
                  </p>
                  <p>
                    Người nhờ: <strong>{order.requester?.fullName}</strong>
                  </p>
                  <p>
                    Runner nhận:{' '}
                    <strong>{order.runner ? order.runner.fullName : 'Chưa có'}</strong>
                  </p>
                </div>

                {order.cancelReason && (
                  <div className="rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-900">
                    <strong>Lý do xin hủy:</strong> {order.cancelReason}
                  </div>
                )}

                {/* Action buttons */}
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  {order.status === 'OPEN' && !isRequester && (
                    <button
                      type="button"
                      onClick={() => handleAccept(order.id)}
                      disabled={isBusy}
                      className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {isBusy ? 'Đang nhận...' : 'Nhận đơn này'}
                    </button>
                  )}

                  {(order.status === 'IN_PROGRESS' || order.status === 'CANCEL_REQUESTED') &&
                    isRequester && (
                      <button
                        type="button"
                        onClick={() => handleComplete(order.id)}
                        disabled={isBusy}
                        className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {isBusy ? 'Đang giải ngân...' : 'Xác nhận đã giao & Giải ngân'}
                      </button>
                    )}

                  {((order.status === 'OPEN' && isRequester) ||
                    (order.status === 'IN_PROGRESS' && (isRequester || isRunner))) && (
                    <button
                      type="button"
                      onClick={() =>
                        setCancelTargetId((prev) => (prev === order.id ? null : order.id))
                      }
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      {order.status === 'OPEN' ? 'Hủy đơn' : 'Xin hủy có lý do'}
                    </button>
                  )}

                  {order.status === 'CANCEL_REQUESTED' &&
                    (isRequester || isRunner) &&
                    order.cancelRequestedBy !== user?.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleResolveCancel(order.id, true)}
                          disabled={isBusy}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          Đồng ý hủy &amp; Hoàn UC
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveCancel(order.id, false)}
                          disabled={isBusy}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          Từ chối hủy
                        </button>
                      </>
                    )}
                </div>

                {cancelTargetId === order.id && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Nhập lý do xin hủy đơn..."
                      className="flex-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleRequestCancel(order.id)}
                      disabled={isBusy}
                      className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      Xác nhận gửi
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
