import { useEffect, useState } from 'react';
import {
  checkInCampus,
  getMemberReviews,
  getMyCheckIns,
  listMembers,
  submitReputationReview,
} from '../services/reputationService';

function formatDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('vi-VN');
}

export default function ReputationPage() {
  const [checkInData, setCheckInData] = useState(null);
  const [note, setNote] = useState('');
  const [coords, setCoords] = useState({ latitude: '', longitude: '' });
  const [locating, setLocating] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  const [members, setMembers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMember, setSelectedMember] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadInitialData = async (query = '') => {
    try {
      const [ci, mem] = await Promise.all([getMyCheckIns(), listMembers(query)]);
      setCheckInData(ci);
      setMembers(mem.members || []);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Không thể tải dữ liệu Check-in GPS & Uy tín.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const handleSearchMembers = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await listMembers(searchQuery);
      setMembers(data.members || []);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tìm kiếm thành viên.'
      );
    }
  };

  const handleSelectMember = async (member) => {
    setSelectedMember(member);
    setError('');
    try {
      const data = await getMemberReviews(member.id);
      setSelectedMember({ ...data.targetUser, isSelf: member.isSelf });
      setReviews(data.reviews || []);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tải nhận xét của thành viên.'
      );
    }
  };

  const handleGetGpsLocation = () => {
    setError('');
    setSuccess('');
    if (!navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        });
        setLocating(false);
      },
      () => {
        setError(
          'Không thể lấy vị trí GPS. Vui lòng cấp quyền vị trí cho trình duyệt hoặc nhập tọa độ kiểm thử.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCheckIn = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!coords.latitude || !coords.longitude) {
      setError('Vui lòng lấy vị trí GPS trước khi check-in.');
      return;
    }

    setCheckingIn(true);
    try {
      const data = await checkInCampus({
        latitude: Number(coords.latitude),
        longitude: Number(coords.longitude),
        note,
      });
      setSuccess(data.message);
      setNote('');
      const ci = await getMyCheckIns();
      setCheckInData(ci);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Check-in GPS thất bại. Vui lòng thử lại.'
      );
    } finally {
      setCheckingIn(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!selectedMember) return;
    setError('');
    setSuccess('');

    if (!comment.trim()) {
      setError('Vui lòng nhập nhận xét trước khi gửi đánh giá.');
      return;
    }

    setSubmittingReview(true);
    try {
      const data = await submitReputationReview({
        targetUserId: selectedMember.id,
        rating,
        comment: comment.trim(),
      });
      setSuccess(data.message);
      setComment('');
      await handleSelectMember({ ...data.targetUser, isSelf: false });
      const mem = await listMembers(searchQuery);
      setMembers(mem.members || []);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể gửi đánh giá uy tín.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang tải dữ liệu Check-in GPS & Uy tín...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Check-in GPS tại trường
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tâm ĐH Quy Nhơn: {checkInData?.campus?.lat}, {checkInData?.campus?.lng} (bán kính{' '}
                {checkInData?.campus?.radiusMeters}m)
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                checkInData?.checkedInToday
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {checkInData?.checkedInToday ? 'Đã check-in hôm nay' : 'Chưa check-in'}
            </span>
          </div>

          <form onSubmit={handleCheckIn} className="space-y-3" noValidate>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={locating}
                onClick={handleGetGpsLocation}
                className="rounded-lg border border-blue-600 px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-60"
              >
                {locating ? 'Đang định vị...' : 'Lấy tọa độ GPS hiện tại'}
              </button>
              {checkInData?.campus && (
                <button
                  type="button"
                  onClick={() =>
                    setCoords({
                      latitude: String(checkInData.campus.lat),
                      longitude: String(checkInData.campus.lng),
                    })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Điền tọa độ QNU mẫu
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Vĩ độ (Latitude)
                </label>
                <input
                  type="number"
                  step="any"
                  value={coords.latitude}
                  onChange={(e) =>
                    setCoords((prev) => ({ ...prev, latitude: e.target.value }))
                  }
                  placeholder="13.7590"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Kinh độ (Longitude)
                </label>
                <input
                  type="number"
                  step="any"
                  value={coords.longitude}
                  onChange={(e) =>
                    setCoords((prev) => ({ ...prev, longitude: e.target.value }))
                  }
                  placeholder="109.2190"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Ghi chú (tùy chọn)
              </label>
              <input
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="vd: Có mặt tại giảng đường A1"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={checkingIn || checkInData?.checkedInToday}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {checkingIn ? 'Đang kiểm tra vị trí...' : 'Xác nhận Check-in'}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Lịch sử check-in gần đây
            </h3>
            {checkInData?.history?.length ? (
              <ul className="space-y-2 max-h-48 overflow-y-auto text-xs">
                {checkInData.history.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-slate-800">
                        {item.note || 'Check-in tại trường'}
                      </p>
                      <p className="text-slate-500">{formatDateTime(item.createdAt)}</p>
                    </div>
                    <span className="font-semibold text-blue-600">
                      {item.distanceMeters}m
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">Chưa có lịch sử check-in.</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Đánh giá uy tín thành viên
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn một sinh viên để xem nhận xét hoặc chấm điểm uy tín (1–5 sao).
            </p>
          </div>

          <form onSubmit={handleSearchMembers} className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên, MSSV hoặc ngành..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900"
            >
              Tìm
            </button>
          </form>

          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {members.length === 0 ? (
              <p className="p-3 text-xs text-slate-500 text-center">
                Không tìm thấy thành viên phù hợp.
              </p>
            ) : (
              members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMember(m)}
                  className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors ${
                    selectedMember?.id === m.id ? 'bg-blue-50/70' : ''
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {m.fullName} {m.isSelf ? '(Bạn)' : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.studentId || 'Chưa có MSSV'} • {m.major || 'Chưa rõ ngành'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-sm font-bold text-amber-600">
                      ★ {Number(m.reputationScore).toFixed(1)}
                    </span>
                    <p className="text-[11px] text-slate-400">
                      {m.reputationCount} lượt
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>

          {selectedMember && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedMember.fullName}
                </h3>
                <span className="text-xs font-semibold text-amber-600">
                  ★ {Number(selectedMember.reputationScore).toFixed(1)} (
                  {selectedMember.reputationCount} đánh giá)
                </span>
              </div>

              {!selectedMember.isSelf && (
                <form onSubmit={handleSubmitReview} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-700">
                      Chấm điểm:
                    </span>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className={`text-lg leading-none ${
                          star <= rating ? 'text-amber-500' : 'text-slate-300'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="text-xs text-slate-500">({rating}/5)</span>
                  </div>

                  <textarea
                    rows={2}
                    maxLength={300}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Nhập nhận xét về độ uy tín của thành viên..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />

                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
                  </button>
                </form>
              )}

              <div className="space-y-2 max-h-40 overflow-y-auto">
                {reviews.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Chưa có nhận xét nào cho thành viên này.
                  </p>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800">
                          {rev.reviewer?.fullName}
                        </span>
                        <span className="font-bold text-amber-600">
                          ★ {rev.rating}/5
                        </span>
                      </div>
                      <p className="text-slate-700 mt-1">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
