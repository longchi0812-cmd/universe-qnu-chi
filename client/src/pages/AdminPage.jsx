import { useEffect, useState } from 'react';
import AdminGradesImportTab from '../components/AdminGradesImportTab';
import AdminModerationAuditTab from '../components/AdminModerationAuditTab';
import {
  autoScheduleClasses,
  createUserByAdmin,
  deleteUserAccount,
  getAdminOverview,
  getAdminSchedule,
  updateUserRole,
} from '../services/adminService';

const INITIAL_NEW_USER = {
  studentId: '',
  fullName: '',
  email: '',
  major: '',
  password: '',
  role: 'USER',
  ucBalance: '250',
};

export default function AdminPage({ currentUser, forcedTab }) {
  const [subTab, setSubTab] = useState(forcedTab || 'users'); // users | schedule | grades | moderation
  const [overview, setOverview] = useState(null);
  const [scheduleData, setScheduleData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newUser, setNewUser] = useState(INITIAL_NEW_USER);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadOverview = async (q = searchQuery) => {
    try {
      const [overviewRes, scheduleRes] = await Promise.all([
        getAdminOverview(q),
        getAdminSchedule(),
      ]);
      setOverview(overviewRes);
      setScheduleData(scheduleRes);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tải dữ liệu quản trị.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview('');
  }, []);

  useEffect(() => {
    if (forcedTab) {
      setSubTab(forcedTab);
      setError('');
      setSuccess('');
    }
  }, [forcedTab]);

  const handleAutoSchedule = async () => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await autoScheduleClasses();
      setScheduleData(data);
      setSuccess(data.message);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể xếp thời khóa biểu tự động.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setError('');
    loadOverview(searchQuery);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await createUserByAdmin({
        ...newUser,
        ucBalance: Number(newUser.ucBalance || 250),
      });
      setSuccess(data.message);
      setNewUser(INITIAL_NEW_USER);
      setShowCreateForm(false);
      await loadOverview();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể thêm tài khoản mới.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleRole = async (targetUser) => {
    const nextRole = targetUser.role === 'ADMIN' ? 'USER' : 'ADMIN';
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await updateUserRole(targetUser.id, nextRole);
      setSuccess(data.message);
      await loadOverview();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đổi quyền tài khoản.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa vĩnh viễn tài khoản "${targetUser.fullName}"?`
    );
    if (!confirmed) return;

    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await deleteUserAccount(targetUser.id);
      setSuccess(data.message);
      await loadOverview();
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa tài khoản.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang tải bảng điều khiển quản trị...
      </div>
    );
  }

  const stats = overview?.stats || {};

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Quản trị & Thống kê hệ thống
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi số liệu toàn trường và quản lý tài khoản sinh viên / quản trị viên.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSubTab('users');
              setError('');
              setSuccess('');
            }}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'users'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Quản lý người dùng
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('schedule');
              setError('');
              setSuccess('');
            }}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'schedule'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Xếp TKB tự động
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('grades');
              setError('');
              setSuccess('');
            }}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'grades'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Nhập điểm hàng loạt
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('moderation');
              setError('');
              setSuccess('');
            }}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'moderation'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Kiểm duyệt &amp; Kiểm toán
          </button>
          {subTab === 'users' && (
            <button
              type="button"
              onClick={() => {
                setShowCreateForm((prev) => !prev);
                setError('');
                setSuccess('');
              }}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {showCreateForm ? 'Đóng form thêm' : '+ Thêm sinh viên mới'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Tổng sinh viên</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">
            {stats.totalStudents ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Tổng {stats.totalUsers ?? 0} tài khoản
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Lớp học phần</p>
          <p className="text-2xl font-bold text-indigo-600 mt-1">
            {stats.totalCourseClasses ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Đang mở đăng ký</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Lượt đăng ký</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {stats.totalEnrollments ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Tổng lượt ĐKHP</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Tỷ lệ đóng học phí</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {stats.tuitionPaidRate ?? 0}%
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {stats.paidInvoices ?? 0}/{stats.totalInvoices ?? 0} hóa đơn đã xong
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm col-span-2 md:col-span-1">
          <p className="text-xs text-slate-500 font-medium">Tổng báo cáo</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">
            {stats.totalReports ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Báo cáo vi phạm bài viết</p>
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

      {subTab === 'users' && showCreateForm && (
        <form
          onSubmit={handleCreateUser}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          noValidate
        >
          <h2 className="text-base font-bold text-slate-900">
            Thêm tài khoản sinh viên mới
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mã sinh viên (10 số) *
              </label>
              <input
                type="text"
                maxLength={10}
                value={newUser.studentId}
                onChange={(e) =>
                  setNewUser((p) => ({
                    ...p,
                    studentId: e.target.value.replace(/\D/g, '').slice(0, 10),
                  }))
                }
                placeholder="4551050099"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Họ và tên *
              </label>
              <input
                type="text"
                value={newUser.fullName}
                onChange={(e) =>
                  setNewUser((p) => ({
                    ...p,
                    fullName: e.target.value.replace(/[^\p{L}\s]/gu, ''),
                  }))
                }
                placeholder="Nguyễn Văn Bình"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                value={newUser.email}
                onChange={(e) =>
                  setNewUser((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="binh@qnu.edu.vn"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ngành học
              </label>
              <input
                type="text"
                value={newUser.major}
                onChange={(e) =>
                  setNewUser((p) => ({
                    ...p,
                    major: e.target.value.replace(/[^\p{L}\s]/gu, ''),
                  }))
                }
                placeholder="Công nghệ thông tin"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mật khẩu khởi tạo *
              </label>
              <input
                type="password"
                value={newUser.password}
                onChange={(e) =>
                  setNewUser((p) => ({ ...p, password: e.target.value }))
                }
                placeholder="Ít nhất 8 ký tự mạnh"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quyền
                </label>
                <select
                  value={newUser.role}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, role: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                >
                  <option value="USER">USER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Xu UC
                </label>
                <input
                  type="number"
                  min={0}
                  value={newUser.ucBalance}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, ucBalance: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? 'Đang tạo...' : 'Tạo tài khoản'}
          </button>
        </form>
      )}

      {subTab === 'users' && (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            Quản lý tài khoản người dùng ({overview?.users?.length ?? 0})
          </h2>

          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên, MSSV, email..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
            >
              Tìm
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2 pr-3">Sinh viên</th>
                <th className="py-2 pr-3">MSSV</th>
                <th className="py-2 pr-3">Ngành</th>
                <th className="py-2 pr-3">Xu UC</th>
                <th className="py-2 pr-3">Quyền</th>
                <th className="py-2">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(overview?.users || []).map((u) => {
                const isSelf = u.id === currentUser?.id;
                const isAdmin = u.role === 'ADMIN';
                return (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-900">
                        {u.fullName} {isSelf ? '(Bạn)' : ''}
                      </p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-700">
                      {u.studentId || '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {u.major || '—'}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-amber-600 text-xs">
                      {u.ucBalance} UC
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isAdmin
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5">
                      {isSelf ? (
                        <span className="text-xs text-slate-400">Đang đăng nhập</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleRole(u)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors ${
                              isAdmin
                                ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                                : 'border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100'
                            }`}
                          >
                            {isAdmin ? 'Hạ xuống USER' : 'Nâng lên ADMIN'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteUser(u)}
                            className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                          >
                            Xóa
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {subTab === 'schedule' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Xếp Thời khóa biểu tự động (Thứ 2–6 • A101–Lab IT 2)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Phân bổ tự động thứ học, phòng học và tiết bắt đầu cho toàn bộ lớp học phần, tránh trùng phòng &amp; trùng giảng viên.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleAutoSchedule}
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy ? 'Đang tối ưu lịch...' : '⚡ Chạy xếp TKB tự động'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            {[2, 3, 4, 5, 6].map((day) => (
              <div
                key={day}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center"
              >
                <p className="text-xs text-slate-500">Thứ {day}</p>
                <p className="text-lg font-bold text-slate-900">
                  {scheduleData?.byDay?.[day] ?? 0} lớp
                </p>
              </div>
            ))}
            <div
              className={`rounded-xl border p-3 text-center ${
                (scheduleData?.conflicts?.length ?? 0) === 0
                  ? 'border-emerald-200 bg-emerald-50'
                  : 'border-rose-200 bg-rose-50'
              }`}
            >
              <p className="text-xs text-slate-600">Xung đột</p>
              <p
                className={`text-lg font-bold ${
                  (scheduleData?.conflicts?.length ?? 0) === 0
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {scheduleData?.conflicts?.length ?? 0}
              </p>
            </div>
          </div>

          {scheduleData?.conflicts?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 space-y-1">
              <p className="font-bold">Phát hiện xung đột lịch hiện tại:</p>
              {scheduleData.conflicts.map((c, idx) => (
                <p key={idx}>• {c.message}</p>
              ))}
            </div>
          )}

          {!scheduleData?.classes?.length ? (
            <p className="text-sm text-slate-500">
              Chưa có lớp học phần nào để xếp lịch.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3">Mã lớp</th>
                    <th className="py-2 pr-3">Học phần</th>
                    <th className="py-2 pr-3">Giảng viên</th>
                    <th className="py-2 pr-3">Thứ</th>
                    <th className="py-2 pr-3">Phòng</th>
                    <th className="py-2">Tiết học</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scheduleData.classes.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-700">
                        {c.classCode}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {c.courseName}
                        <span className="block text-[11px] text-slate-400">
                          {c.courseCode} • {c.credits} TC
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-700">
                        {c.lecturer}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                          Thứ {c.dayOfWeek}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-xs text-indigo-700">
                        {c.room}
                      </td>
                      <td className="py-2.5 text-xs text-slate-700">
                        Tiết {c.startPeriod} – {c.startPeriod + c.periodCount - 1} (
                        {c.periodCount} tiết)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'grades' && (
        <AdminGradesImportTab
          onNotifyError={(msg) => setError(msg)}
          onNotifySuccess={(msg) => setSuccess(msg)}
        />
      )}

      {subTab === 'moderation' && (
        <AdminModerationAuditTab
          onNotifyError={(msg) => setError(msg)}
          onNotifySuccess={(msg) => setSuccess(msg)}
        />
      )}
    </div>
  );
}
