import { useEffect, useState } from 'react';
import {
  acceptCarpoolOffer,
  completeCarpoolTrip,
  createCarpoolRequest,
  fetchCarpoolOverview,
  submitCarpoolOffer,
} from '../services/carpoolService';

const STATUS_META = {
  OPEN: { label: 'Đang chờ ghép', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  MATCHED: { label: 'Đã ghép tài xế', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  COMPLETED: { label: 'Hoàn tất & Đã giải ngân', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

const INITIAL_FORM = {
  pickupAddress: '',
  dropoffAddress: '',
  pickupLat: '13.7590',
  pickupLng: '109.2189',
  dropoffLat: '',
  dropoffLng: '',
  departureTime: '',
  femaleOnly: false,
  note: '',
};

export default function CarpoolPage({ user, onBalanceUpdated }) {
  const [ucBalance, setUcBalance] = useState(user?.ucBalance ?? 0);
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const [offerInputs, setOfferInputs] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const syncData = (data) => {
    setRequests(data.requests || []);
    if (typeof data.ucBalance === 'number') {
      setUcBalance(data.ucBalance);
      if (onBalanceUpdated) onBalanceUpdated(data.ucBalance);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchCarpoolOverview(filter)
      .then((data) => {
        if (!active) return;
        syncData(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải danh sách đi chung xe.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filter]);

  const handleGetCurrentGps = () => {
    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((p) => ({
          ...p,
          pickupLat: pos.coords.latitude.toFixed(6),
          pickupLng: pos.coords.longitude.toFixed(6),
        }));
      },
      () => {
        setError('Không thể lấy tọa độ GPS. Bạn có thể nhập thủ công hoặc dùng tọa độ QNU mặc định.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await createCarpoolRequest(form);
      syncData(res);
      setForm(INITIAL_FORM);
      setShowForm(false);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đăng yêu cầu đi chung xe.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOffer = async (requestId) => {
    const current = offerInputs[requestId] || { priceUc: '', message: '' };
    setBusyId(requestId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await submitCarpoolOffer(requestId, {
        priceUc: Number(current.priceUc),
        message: current.message,
      });
      syncData(res);
      setOfferInputs((prev) => ({ ...prev, [requestId]: { priceUc: '', message: '' } }));
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi đề xuất giá.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAcceptOffer = async (offerId) => {
    setBusyId(offerId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await acceptCarpoolOffer(offerId);
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể chọn tài xế.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteTrip = async (requestId) => {
    setBusyId(requestId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await completeCarpoolTrip(requestId);
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể hoàn tất chuyến đi.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Đi chung xe sinh viên (Carpool)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Đăng yêu cầu đi chung kèm tọa độ GPS, tùy chọn chỉ ghép nữ; tài xế báo giá và thanh toán qua ví UC.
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
              {showForm ? 'Đóng biểu mẫu' : '+ Đăng yêu cầu đi chung'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { key: 'ALL', label: 'Tất cả chuyến' },
            { key: 'OPEN', label: 'Đang chờ ghép' },
            { key: 'MY_TRIPS', label: 'Chuyến của tôi' },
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
            <input
              type="text"
              placeholder="Điểm đón (vd: Cổng chính ĐH Quy Nhơn) *"
              value={form.pickupAddress}
              onChange={(e) => setForm((p) => ({ ...p, pickupAddress: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Điểm đến (vd: Bến xe Quy Nhơn) *"
              value={form.dropoffAddress}
              onChange={(e) => setForm((p) => ({ ...p, dropoffAddress: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Vĩ độ điểm đón (Lat)"
                value={form.pickupLat}
                onChange={(e) => setForm((p) => ({ ...p, pickupLat: e.target.value }))}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Kinh độ điểm đón (Lng)"
                value={form.pickupLng}
                onChange={(e) => setForm((p) => ({ ...p, pickupLng: e.target.value }))}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleGetCurrentGps}
                className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
              >
                Lấy GPS
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Vĩ độ điểm đến (tùy chọn)"
                value={form.dropoffLat}
                onChange={(e) => setForm((p) => ({ ...p, dropoffLat: e.target.value }))}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Kinh độ điểm đến (tùy chọn)"
                value={form.dropoffLng}
                onChange={(e) => setForm((p) => ({ ...p, dropoffLng: e.target.value }))}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="text"
              placeholder="Giờ xuất phát (vd: 17:30 hôm nay) *"
              value={form.departureTime}
              onChange={(e) => setForm((p) => ({ ...p, departureTime: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Ghi chú (vd: Có 1 balo nhỏ)"
              value={form.note}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="sm:col-span-2 flex items-center gap-2 text-sm font-medium text-pink-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.femaleOnly}
                onChange={(e) => setForm((p) => ({ ...p, femaleOnly: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300"
              />
              Chỉ ghép tài xế Nữ (Female Only)
            </label>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Đang đăng...' : 'Đăng yêu cầu đi chung'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải danh sách chuyến đi chung...
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có yêu cầu đi chung xe nào. Hãy tạo yêu cầu đầu tiên!
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((reqItem) => {
            const statusInfo = STATUS_META[reqItem.status] || STATUS_META.OPEN;
            const isPassenger = reqItem.passengerId === user?.id;
            const offerDraft = offerInputs[reqItem.id] || { priceUc: '', message: '' };

            return (
              <div
                key={reqItem.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </span>
                    {reqItem.femaleOnly && (
                      <span className="rounded-full border border-pink-200 bg-pink-50 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
                        ♀ Chỉ ghép nữ
                      </span>
                    )}
                    <span className="text-xs font-medium text-slate-500">
                      Xuất phát: <strong className="text-slate-800">{reqItem.departureTime}</strong>
                    </span>
                  </div>
                  {reqItem.agreedPriceUc > 0 && (
                    <span className="text-sm font-bold text-amber-600">
                      Giá chốt: {reqItem.agreedPriceUc} UC
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <div>
                    <p className="text-slate-500">Điểm đón:</p>
                    <p className="font-bold text-slate-900 text-sm">{reqItem.pickupAddress}</p>
                    {reqItem.pickupLat !== null && reqItem.pickupLng !== null && (
                      <p className="text-[11px] text-slate-400">
                        GPS: {reqItem.pickupLat}, {reqItem.pickupLng}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-slate-500">Điểm đến:</p>
                    <p className="font-bold text-slate-900 text-sm">{reqItem.dropoffAddress}</p>
                    {reqItem.dropoffLat !== null && reqItem.dropoffLng !== null && (
                      <p className="text-[11px] text-slate-400">
                        GPS: {reqItem.dropoffLat}, {reqItem.dropoffLng}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    Hành khách: <strong>{reqItem.passenger?.fullName}</strong>
                    {reqItem.note ? ` • Ghi chú: ${reqItem.note}` : ''}
                  </span>
                  {reqItem.driver && (
                    <span className="text-emerald-700 font-semibold">
                      Tài xế: {reqItem.driver.fullName}
                    </span>
                  )}
                </div>

                {/* Offers List */}
                {reqItem.offers?.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <p className="text-xs font-bold text-slate-700">
                      Đề xuất giá từ tài xế ({reqItem.offers.length})
                    </p>
                    <div className="space-y-2">
                      {reqItem.offers.map((offer) => (
                        <div
                          key={offer.id}
                          className="rounded-xl border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-bold text-slate-900">
                              {offer.driver?.fullName}
                            </span>{' '}
                            • <strong className="text-amber-600">{offer.priceUc} UC</strong>
                            {offer.message ? ` — "${offer.message}"` : ''}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                              {offer.status}
                            </span>
                            {reqItem.status === 'OPEN' && isPassenger && offer.status === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() => handleAcceptOffer(offer.id)}
                                disabled={busyId === offer.id}
                                className="rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                              >
                                {busyId === offer.id ? 'Đang chọn...' : 'Chọn tài xế'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Driver Offer Form */}
                {reqItem.status === 'OPEN' && !isPassenger && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                    <input
                      type="number"
                      min={1}
                      placeholder="Giá đề xuất (UC) *"
                      value={offerDraft.priceUc}
                      onChange={(e) =>
                        setOfferInputs((prev) => ({
                          ...prev,
                          [reqItem.id]: { ...offerDraft, priceUc: e.target.value },
                        }))
                      }
                      className="w-40 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Lời nhắn cho hành khách (tùy chọn)"
                      value={offerDraft.message}
                      onChange={(e) =>
                        setOfferInputs((prev) => ({
                          ...prev,
                          [reqItem.id]: { ...offerDraft, message: e.target.value },
                        }))
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendOffer(reqItem.id)}
                      disabled={busyId === reqItem.id}
                      className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {busyId === reqItem.id ? 'Đang gửi...' : 'Gửi báo giá'}
                    </button>
                  </div>
                )}

                {/* Complete Trip */}
                {reqItem.status === 'MATCHED' && isPassenger && (
                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleCompleteTrip(reqItem.id)}
                      disabled={busyId === reqItem.id}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {busyId === reqItem.id
                        ? 'Đang xử lý...'
                        : `Hoàn tất chuyến đi & Giải ngân ${reqItem.agreedPriceUc} UC`}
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
