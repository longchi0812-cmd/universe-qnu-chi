import { useEffect, useState } from 'react';
import {
  fetchFriendsOverview,
  removeFriendOrCancel,
  respondFriendRequest,
  searchStudents,
  sendFriendRequest,
} from '../services/friendService';
import { resolveMediaUrl } from '../services/postService';

function StudentAvatar({ user }) {
  if (user?.avatarUrl) {
    return (
      <img
        src={resolveMediaUrl(user.avatarUrl)}
        alt={user.fullName}
        className="h-10 w-10 rounded-full object-cover border border-slate-200"
      />
    );
  }
  return (
    <div className="h-10 w-10 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center">
      {user?.fullName?.charAt(0)?.toUpperCase() || 'S'}
    </div>
  );
}

export default function FriendsPage() {
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState([]);
  const [friends, setFriends] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const syncOverview = (overview) => {
    setFriends(overview.friends || []);
    setIncomingRequests(overview.incomingRequests || []);
    setOutgoingRequests(overview.outgoingRequests || []);
  };

  const refreshSearch = async (keyword) => {
    setSearching(true);
    try {
      const res = await searchStudents(keyword);
      setStudents(res.students || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tìm kiếm sinh viên.');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([fetchFriendsOverview(), searchStudents('')])
      .then(([overview, searchRes]) => {
        if (!active) return;
        syncOverview(overview);
        setStudents(searchRes.students || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải danh sách bạn bè.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    setError('');
    await refreshSearch(query);
  };

  const handleSendRequest = async (targetUserId) => {
    setBusyId(targetUserId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await sendFriendRequest(targetUserId);
      syncOverview(res);
      setSuccessMsg(res.message);
      await refreshSearch(query);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi lời mời kết bạn.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (requestId, action) => {
    setBusyId(requestId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await respondFriendRequest(requestId, action);
      syncOverview(res);
      setSuccessMsg(res.message);
      await refreshSearch(query);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể phản hồi lời mời.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveOrCancel = async (otherUserId) => {
    setBusyId(otherUserId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await removeFriendOrCancel(otherUserId);
      syncOverview(res);
      setSuccessMsg(res.message);
      await refreshSearch(query);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể cập nhật quan hệ bạn bè.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 text-center text-sm text-slate-600">
        Đang tải danh sách sinh viên và bạn bè...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <h1 className="text-xl font-bold text-slate-900">Tìm kiếm &amp; Kết bạn</h1>
        <p className="text-sm text-slate-600 mt-1">
          Tìm kiếm sinh viên theo họ tên, mã sinh viên hoặc ngành học (hỗ trợ tiếng Việt không dấu).
        </p>

        <form onSubmit={handleSearchSubmit} className="mt-4 flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nhập tên (vd: nguyen van an), MSSV hoặc ngành học..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={searching}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {searching ? 'Đang tìm...' : 'Tìm kiếm'}
          </button>
        </form>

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
      </div>

      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-5 space-y-3">
          <h2 className="text-sm font-bold text-amber-900">
            Lời mời kết bạn nhận được ({incomingRequests.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {incomingRequests.map((req) => (
              <div
                key={req.requestId}
                className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <StudentAvatar user={req.user} />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {req.user.fullName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {req.user.studentId || 'Chưa có MSSV'} • {req.user.major || 'QNU'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRespond(req.requestId, 'ACCEPT')}
                    disabled={busyId === req.requestId}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    Chấp nhận
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(req.requestId, 'REJECT')}
                    disabled={busyId === req.requestId}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Từ chối
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search Results */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Kết quả tìm kiếm sinh viên</h2>
          <span className="text-xs text-slate-500">{students.length} sinh viên</span>
        </div>

        {students.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            Không tìm thấy sinh viên nào khớp với từ khóa.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {students.map((stu) => (
              <div
                key={stu.id}
                className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <StudentAvatar user={stu} />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{stu.fullName}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {stu.studentId || 'Chưa có MSSV'} • {stu.major || 'Chưa cập nhật ngành'}
                    </p>
                  </div>
                </div>

                <div>
                  {stu.relationStatus === 'ACCEPTED' ? (
                    <span className="inline-block rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                      Bạn bè
                    </span>
                  ) : stu.relationStatus === 'PENDING_SENT' ? (
                    <button
                      type="button"
                      onClick={() => handleRemoveOrCancel(stu.id)}
                      disabled={busyId === stu.id}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Đã gửi • Hủy
                    </button>
                  ) : stu.relationStatus === 'PENDING_RECEIVED' ? (
                    <button
                      type="button"
                      onClick={() => handleRespond(stu.requestId, 'ACCEPT')}
                      disabled={busyId === stu.requestId}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Chấp nhận kết bạn
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSendRequest(stu.id)}
                      disabled={busyId === stu.id}
                      className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {busyId === stu.id ? 'Đang gửi...' : '+ Kết bạn'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Current Friends & Outgoing Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Danh sách bạn bè ({friends.length})
            </h2>
          </div>
          {friends.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              Bạn chưa có người bạn nào. Hãy tìm kiếm và kết bạn ở trên nhé!
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {friends.map((f) => (
                <div key={f.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <StudentAvatar user={f} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{f.fullName}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {f.studentId || 'Chưa có MSSV'} • {f.major || 'QNU'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveOrCancel(f.id)}
                    disabled={busyId === f.id}
                    className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Hủy kết bạn
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Lời mời đã gửi ({outgoingRequests.length})
            </h2>
          </div>
          {outgoingRequests.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              Không có lời mời kết bạn nào đang chờ phản hồi.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {outgoingRequests.map((req) => (
                <div
                  key={req.requestId}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StudentAvatar user={req.user} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {req.user.fullName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {req.user.studentId || 'Chưa có MSSV'} • {req.user.major || 'QNU'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveOrCancel(req.user.id)}
                    disabled={busyId === req.user.id}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Hủy lời mời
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
