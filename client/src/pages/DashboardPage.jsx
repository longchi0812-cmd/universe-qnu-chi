import { useEffect, useState } from 'react';
import {
  getAcademicDashboard,
  seedQnuAcademicData,
} from '../services/academicService';

function getGreetingByHour(hour) {
  if (hour >= 5 && hour < 11) return 'Chào buổi sáng';
  if (hour >= 11 && hour < 13) return 'Chào buổi trưa';
  if (hour >= 13 && hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('vi-VN');
}

export default function DashboardPage({ user }) {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const greeting = getGreetingByHour(new Date().getHours());

  useEffect(() => {
    getAcademicDashboard()
      .then((data) => setDashboard(data))
      .catch((err) => {
        setError(
          err?.response?.data?.message ||
            'Không thể tải dữ liệu tổng quan học vụ.'
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSeedQnu = async () => {
    setError('');
    setSuccess('');
    setSeeding(true);
    try {
      const data = await seedQnuAcademicData();
      setDashboard(data);
      setSuccess(data.message);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể nạp dữ liệu mẫu QNU.'
      );
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang tải tổng quan học vụ...
      </div>
    );
  }

  const progress = dashboard?.progressPercent ?? 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-gradient-to-r from-blue-700 to-indigo-700 rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-blue-100 font-semibold">
            UniVerse QNU • Bảng điều khiển học vụ
          </p>
          <h1 className="text-2xl font-bold mt-1">
            {greeting}, {user?.fullName || 'Sinh viên'}!
          </h1>
          <p className="text-sm text-blue-100 mt-1">
            {user?.studentId ? `MSSV: ${user.studentId}` : 'Sinh viên ĐH Quy Nhơn'} •{' '}
            {user?.major || 'Chưa cập nhật ngành học'}
          </p>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedQnu}
          className="self-start sm:self-auto rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-blue-700 shadow hover:bg-blue-50 disabled:opacity-60 transition-colors"
        >
          {seeding ? 'Đang nạp dữ liệu...' : 'Nạp dữ liệu mẫu QNU'}
        </button>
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">GPA học kỳ (Hệ 4)</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">
            {(dashboard?.gpa ?? 0).toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Thang điểm 4.00</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">CPA tích lũy (Hệ 4)</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {(dashboard?.cpa ?? 0).toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Toàn khóa học</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Tín chỉ tích lũy</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {dashboard?.earnedCredits ?? 0}
            <span className="text-sm font-normal text-slate-400">
              /{dashboard?.requiredCredits ?? 130}
            </span>
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Chuẩn tốt nghiệp</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Môn kỳ hiện tại</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {dashboard?.currentCoursesCount ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Học phần đang theo học</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col items-center justify-center text-center">
          <h2 className="text-base font-bold text-slate-900 mb-4">
            Tiến độ tốt nghiệp
          </h2>
          <div className="relative h-36 w-36 flex items-center justify-center">
            <svg className="h-36 w-36 -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="12"
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="#2563eb"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-slate-900">
                {progress}%
              </span>
              <span className="text-[11px] text-slate-500">Hoàn thành</span>
            </div>
          </div>
          <p className="text-xs text-slate-600 mt-4">
            Đã tích lũy <strong>{dashboard?.earnedCredits ?? 0}</strong> /{' '}
            <strong>{dashboard?.requiredCredits ?? 130}</strong> tín chỉ
          </p>
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">
            5 điểm học phần gần nhất
          </h2>
          {!dashboard?.recentGrades?.length ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              Chưa có dữ liệu điểm. Bấm nút <strong>Nạp dữ liệu mẫu QNU</strong> ở
              trên để xem thử.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3">Mã HP</th>
                    <th className="py-2 pr-3">Tên học phần</th>
                    <th className="py-2 pr-3">TC</th>
                    <th className="py-2 pr-3">Hệ 10</th>
                    <th className="py-2 pr-3">Hệ 4</th>
                    <th className="py-2">Chữ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard.recentGrades.map((g) => (
                    <tr key={g.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">
                        {g.courseCode}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {g.courseName}
                        <span className="block text-[11px] font-normal text-slate-400">
                          {g.semester}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">{g.credits}</td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {g.score10?.toFixed(1)}
                      </td>
                      <td className="py-2.5 pr-3 text-blue-600 font-semibold">
                        {g.score4?.toFixed(1)}
                      </td>
                      <td className="py-2.5">
                        <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          {g.letterGrade}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-4">
          Thông báo học vụ QNU
        </h2>
        {!dashboard?.announcements?.length ? (
          <p className="text-sm text-slate-500">
            Chưa có thông báo học vụ nào.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dashboard.announcements.map((ann) => (
              <div
                key={ann.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    {ann.category}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatDate(ann.publishedAt)}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{ann.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {ann.summary}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
