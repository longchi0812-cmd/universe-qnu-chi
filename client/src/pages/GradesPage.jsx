import { useEffect, useState } from 'react';
import { fetchGradesReport, seedSampleGrades } from '../services/gradesService';

function formatScore(value) {
  return value === null || value === undefined ? '—' : Number(value).toFixed(1);
}

function getGradeBadgeStyle(letterGrade, status) {
  if (letterGrade === 'F' || status === 'FAILED') {
    return 'bg-red-100 text-red-700 border-red-200';
  }
  if (!letterGrade || status === 'IN_PROGRESS') {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (letterGrade === 'A+' || letterGrade === 'A') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  return 'bg-blue-50 text-blue-700 border-blue-200';
}

export default function GradesPage() {
  const [report, setReport] = useState(null);
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchGradesReport(semesterFilter)
      .then((data) => {
        if (!active) return;
        setReport(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.message || 'Không thể tải dữ liệu bảng điểm.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [semesterFilter]);

  const handleSeedSample = async () => {
    setSeeding(true);
    setError('');
    setSuccessMsg('');
    try {
      const data = await seedSampleGrades();
      setReport(data);
      setSemesterFilter('ALL');
      setSuccessMsg(data.message || 'Đã nạp dữ liệu bảng điểm mẫu.');
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể nạp dữ liệu bảng điểm mẫu.'
      );
    } finally {
      setSeeding(false);
    }
  };

  if (loading && !report) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 text-center text-sm text-slate-600">
        Đang tải bảng điểm học tập...
      </div>
    );
  }

  const summary = report?.summary || {
    cpa4: 0,
    gpa10: 0,
    earnedCredits: 0,
    classification: 'Chưa xếp loại',
    failedCount: 0,
  };
  const failedCourses = report?.failedCourses || [];
  const semesters = report?.semesters || [];

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Tra cứu Bảng điểm &amp; Cảnh báo nợ môn
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Thống kê CPA hệ 4, GPA hệ 10, xếp loại học lực và theo dõi điểm thành phần từng học kỳ.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSeedSample}
            disabled={seeding}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {seeding ? 'Đang nạp dữ liệu...' : 'Nạp điểm thành phần & mẫu nợ môn'}
          </button>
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
          <p className="text-xs font-medium text-slate-500">CPA (Hệ 4)</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">
            {Number(summary.cpa4).toFixed(2)}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">Thang điểm 4.00</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">GPA (Hệ 10)</p>
          <p className="text-2xl font-bold text-indigo-700 mt-1">
            {Number(summary.gpa10).toFixed(2)}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">Thang điểm 10.00</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Tín chỉ đạt</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {summary.earnedCredits}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">Không tính môn điểm F</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Xếp loại học lực</p>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {summary.classification}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">Theo chuẩn hệ 4</p>
        </div>
      </div>

      {/* F-Grade Warning Box */}
      {failedCourses.length > 0 ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-red-800">
              Cảnh báo nợ môn: Bạn có {failedCourses.length} học phần bị điểm F
            </h2>
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">
              Cần học lại
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {failedCourses.map((course) => (
              <div
                key={course.id}
                className="rounded-xl border border-red-200 bg-white px-4 py-3 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-mono font-bold text-red-700">
                    {course.courseCode} • {course.semester}
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {course.courseName}
                  </p>
                  <p className="text-xs text-slate-500">{course.credits} tín chỉ</p>
                </div>
                <div className="text-right">
                  <span className="inline-block rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                    Điểm F ({formatScore(course.score10)})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm text-emerald-800 font-medium">
          Tuyệt vời! Hiện tại bạn không có học phần nào bị điểm F (nợ môn).
        </div>
      )}

      {/* Semester Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-semibold text-slate-800">
          Chi tiết điểm theo học kỳ
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor="gradesSemesterFilter" className="text-xs font-medium text-slate-600">
            Học kỳ:
          </label>
          <select
            id="gradesSemesterFilter"
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="ALL">Tất cả học kỳ</option>
            {(report?.availableSemesters || []).map((sem) => (
              <option key={sem} value={sem}>
                {sem}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Semester Grade Tables */}
      {semesters.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có dữ liệu điểm học phần. Bạn có thể bấm nút{' '}
          <strong>Nạp điểm thành phần &amp; mẫu nợ môn</strong> ở trên để xem thử.
        </div>
      ) : (
        <div className="space-y-4">
          {semesters.map((sem) => (
            <section
              key={sem.semester}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
            >
              <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{sem.semester}</h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span>
                    GPA hệ 4: <strong className="text-blue-700">{sem.gpa4.toFixed(2)}</strong>
                  </span>
                  <span>
                    GPA hệ 10: <strong className="text-indigo-700">{sem.gpa10.toFixed(2)}</strong>
                  </span>
                  <span>
                    TC đạt: <strong className="text-emerald-700">{sem.earnedCredits}</strong>
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 text-xs text-slate-500 bg-white">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Mã HP</th>
                      <th className="px-4 py-2.5 font-medium">Tên học phần</th>
                      <th className="px-3 py-2.5 font-medium text-center">TC</th>
                      <th className="px-3 py-2.5 font-medium text-center">CC</th>
                      <th className="px-3 py-2.5 font-medium text-center">GK</th>
                      <th className="px-3 py-2.5 font-medium text-center">CK</th>
                      <th className="px-3 py-2.5 font-medium text-center">Tổng</th>
                      <th className="px-5 py-2.5 font-medium text-right">Điểm chữ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sem.courses.map((course) => {
                      const badgeStyle = getGradeBadgeStyle(course.letterGrade, course.status);
                      return (
                        <tr key={course.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700">
                            {course.courseCode}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {course.courseName}
                            {course.isConditional && (
                              <span className="ml-2 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                Không tính ĐTB (*)
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center text-slate-700">{course.credits}</td>
                          <td className="px-3 py-3 text-center text-slate-600">
                            {formatScore(course.attendanceScore)}
                          </td>
                          <td className="px-3 py-3 text-center text-slate-600">
                            {formatScore(course.midtermScore)}
                          </td>
                          <td className="px-3 py-3 text-center text-slate-600">
                            {formatScore(course.finalScore)}
                          </td>
                          <td className="px-3 py-3 text-center font-semibold text-slate-900">
                            {formatScore(course.score10)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeStyle}`}
                            >
                              {course.letterGrade || 'Đang học'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
