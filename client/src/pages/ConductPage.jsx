import { useEffect, useState } from 'react';
import { fetchConductHistory, seedSampleConduct } from '../services/conductService';

function getClassificationStyle(classification) {
  switch (classification) {
    case 'Xuất sắc':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Tốt':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Khá':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'Trung bình':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-red-50 text-red-700 border-red-200';
  }
}

export default function ConductPage() {
  const [data, setData] = useState(null);
  const [academicYear, setAcademicYear] = useState('ALL');
  const [semester, setSemester] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchConductHistory({ academicYear, semester })
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.message || 'Không thể tải lịch sử điểm rèn luyện.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [academicYear, semester]);

  const handleSeedSample = async () => {
    setSeeding(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await seedSampleConduct();
      setData(res);
      setAcademicYear('ALL');
      setSemester('ALL');
      setSuccessMsg(res.message || 'Đã nạp dữ liệu điểm rèn luyện mẫu.');
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể nạp dữ liệu điểm rèn luyện mẫu.'
      );
    } finally {
      setSeeding(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 text-center text-sm text-slate-600">
        Đang tải lịch sử điểm rèn luyện...
      </div>
    );
  }

  const summary = data?.summary || {
    averageScore: 0,
    latestScore: 0,
    latestClassification: 'Chưa có dữ liệu',
    totalSemesters: 0,
    highestScore: 0,
  };
  const records = data?.records || [];
  const availableYears = data?.availableYears || [];

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Tra cứu Điểm rèn luyện
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Theo dõi lịch sử điểm rèn luyện theo năm học, học kỳ, xếp loại và ghi chú thành tích.
            </p>
          </div>
          {summary.totalSemesters === 0 && (
            <button
              type="button"
              onClick={handleSeedSample}
              disabled={seeding}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {seeding ? 'Đang nạp...' : 'Nạp điểm rèn luyện mẫu'}
            </button>
          )}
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

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Điểm TB rèn luyện</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{summary.averageScore}</p>
          <p className="text-xs text-slate-400 mt-0.5">Thang điểm 100</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Kỳ gần nhất</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{summary.latestScore}</p>
          <p className="text-xs text-slate-500 mt-0.5">{summary.latestClassification}</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Điểm cao nhất</p>
          <p className="text-2xl font-bold text-indigo-700 mt-1">{summary.highestScore}</p>
          <p className="text-xs text-slate-400 mt-0.5">Thành tích tốt nhất</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Số kỳ đã đánh giá</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.totalSemesters}</p>
          <p className="text-xs text-slate-400 mt-0.5">Học kỳ tích lũy</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-5 py-3.5 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <label htmlFor="conductYearFilter" className="text-xs font-medium text-slate-600">
            Năm học:
          </label>
          <select
            id="conductYearFilter"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="ALL">Tất cả năm học</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="conductSemesterFilter" className="text-xs font-medium text-slate-600">
            Học kỳ:
          </label>
          <select
            id="conductSemesterFilter"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="ALL">Tất cả học kỳ</option>
            <option value="HK1">Học kỳ 1 (HK1)</option>
            <option value="HK2">Học kỳ 2 (HK2)</option>
          </select>
        </div>
      </div>

      {/* Conduct History List */}
      {records.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có dữ liệu điểm rèn luyện phù hợp. Bạn có thể bấm{' '}
          <strong>Nạp điểm rèn luyện mẫu</strong> để xem thử.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">Năm học</th>
                  <th className="px-4 py-3 font-semibold">Học kỳ</th>
                  <th className="px-4 py-3 font-semibold text-center">Điểm số</th>
                  <th className="px-4 py-3 font-semibold">Xếp loại</th>
                  <th className="px-5 py-3 font-semibold">Ghi chú thành tích</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                      {rec.academicYear}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700 whitespace-nowrap">
                      {rec.semester}
                    </td>
                    <td className="px-4 py-3.5 text-center font-bold text-blue-700">
                      {rec.score}/100
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getClassificationStyle(
                          rec.classification
                        )}`}
                      >
                        {rec.classification}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {rec.achievementNote || 'Không có ghi chú'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
