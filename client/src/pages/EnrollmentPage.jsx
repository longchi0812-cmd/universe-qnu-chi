import { useEffect, useState } from 'react';
import {
  dropCourseClass,
  fetchOpenClasses,
  registerCourseClass,
} from '../services/enrollmentService';

const DAY_LABELS = {
  2: 'Thứ 2',
  3: 'Thứ 3',
  4: 'Thứ 4',
  5: 'Thứ 5',
  6: 'Thứ 6',
  7: 'Thứ 7',
  8: 'Chủ nhật',
};

export default function EnrollmentPage() {
  const [classes, setClasses] = useState([]);
  const [myEnrollments, setMyEnrollments] = useState([]);
  const [totalRegisteredCredits, setTotalRegisteredCredits] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionClassId, setActionClassId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchOpenClasses(search)
      .then((data) => {
        if (!active) return;
        setClasses(data.classes || []);
        setMyEnrollments(data.myEnrollments || []);
        setTotalRegisteredCredits(data.totalRegisteredCredits || 0);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.message || 'Không thể tải danh sách lớp học phần.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search]);

  const handleRegister = async (classId) => {
    setActionClassId(classId);
    setError('');
    setSuccessMsg('');
    try {
      const data = await registerCourseClass(classId);
      setClasses(data.classes || []);
      setMyEnrollments(data.myEnrollments || []);
      setTotalRegisteredCredits(data.totalRegisteredCredits || 0);
      setSuccessMsg(data.message);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể đăng ký lớp học phần.'
      );
    } finally {
      setActionClassId(null);
    }
  };

  const handleDrop = async (classId) => {
    setActionClassId(classId);
    setError('');
    setSuccessMsg('');
    try {
      const data = await dropCourseClass(classId);
      setClasses(data.classes || []);
      setMyEnrollments(data.myEnrollments || []);
      setTotalRegisteredCredits(data.totalRegisteredCredits || 0);
      setSuccessMsg(data.message);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể hủy đăng ký lớp học phần.'
      );
    } finally {
      setActionClassId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Đăng ký &amp; Hủy học phần thời gian thực
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Kiểm tra sĩ số, chống trùng lịch và tự động đồng bộ vào Thời khóa biểu cá nhân.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2 text-right">
              <p className="text-[11px] font-medium text-blue-700">Đã đăng ký</p>
              <p className="text-sm font-bold text-blue-900">
                {myEnrollments.length} lớp • {totalRegisteredCredits} tín chỉ
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm theo mã lớp, mã học phần, tên môn hoặc giảng viên..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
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
      </div>

      {/* My Enrolled Classes Summary */}
      {myEnrollments.length > 0 && (
        <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-5 space-y-3">
          <h2 className="text-sm font-bold text-emerald-900">
            Học phần bạn đã đăng ký ({myEnrollments.length} lớp)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myEnrollments.map((item) => {
              const endPeriod = item.startPeriod + item.periodCount - 1;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-mono font-bold text-emerald-800">
                      {item.classCode} • {item.credits} TC
                    </p>
                    <p className="text-sm font-bold text-slate-900">{item.courseName}</p>
                    <p className="text-xs text-slate-600">
                      {DAY_LABELS[item.dayOfWeek]} (Tiết {item.startPeriod}–{endPeriod}) • Phòng{' '}
                      {item.room}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDrop(item.id)}
                    disabled={actionClassId === item.id}
                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                  >
                    {actionClassId === item.id ? 'Đang hủy...' : 'Hủy lớp'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Open Classes List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Danh sách lớp học phần mở đăng ký
          </h2>
          <span className="text-xs text-slate-500">{classes.length} lớp</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Đang tải danh sách lớp học phần...
          </div>
        ) : classes.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Không tìm thấy lớp học phần nào phù hợp.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs text-slate-500 bg-white">
                <tr>
                  <th className="px-5 py-3 font-medium">Mã lớp</th>
                  <th className="px-4 py-3 font-medium">Học phần</th>
                  <th className="px-3 py-3 font-medium text-center">TC</th>
                  <th className="px-4 py-3 font-medium">Lịch học &amp; Phòng</th>
                  <th className="px-4 py-3 font-medium">Giảng viên</th>
                  <th className="px-4 py-3 font-medium text-center">Sĩ số</th>
                  <th className="px-5 py-3 font-medium text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classes.map((cls) => {
                  const endPeriod = cls.startPeriod + cls.periodCount - 1;
                  const isFull = cls.enrolledCount >= cls.maxSeats;
                  const isBusy = actionClassId === cls.id;

                  return (
                    <tr key={cls.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-blue-700 whitespace-nowrap">
                        {cls.classCode}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">{cls.courseName}</p>
                        <p className="text-xs text-slate-500">{cls.courseCode}</p>
                      </td>
                      <td className="px-3 py-3.5 text-center font-semibold text-slate-700">
                        {cls.credits}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                        <p className="font-semibold">
                          {DAY_LABELS[cls.dayOfWeek]} • Tiết {cls.startPeriod}–{endPeriod}
                        </p>
                        <p className="text-slate-500">Phòng: {cls.room}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">{cls.lecturer}</td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isFull
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {cls.enrolledCount}/{cls.maxSeats}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {cls.isRegistered ? (
                          <button
                            type="button"
                            onClick={() => handleDrop(cls.id)}
                            disabled={isBusy}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 disabled:opacity-60"
                          >
                            {isBusy ? 'Đang hủy...' : 'Hủy đăng ký'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRegister(cls.id)}
                            disabled={isBusy || isFull || cls.isSameCourseRegistered}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
                          >
                            {isBusy
                              ? 'Đang xử lý...'
                              : isFull
                              ? 'Hết chỗ'
                              : cls.isSameCourseRegistered
                              ? 'Đã chọn nhóm khác'
                              : 'Đăng ký'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
