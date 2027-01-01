import { useEffect, useMemo, useState } from 'react';
import { fetchCurriculumProgress } from '../services/curriculumService';

const COURSE_TYPE_BADGES = {
  REQUIRED: { label: 'Bắt buộc', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  ELECTIVE: { label: 'Tự chọn', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  GENERAL: { label: 'Đại cương', className: 'bg-slate-100 text-slate-700 border-slate-200' },
};

const KNOWLEDGE_BLOCK_LABELS = {
  GENERAL: 'Đại cương',
  FOUNDATION: 'Cơ sở ngành',
  MAJOR: 'Chuyên ngành',
  GRADUATION: 'Thực tập & Tốt nghiệp',
};

const STATUS_BADGES = {
  COMPLETED: { label: 'Đã hoàn thành', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  IN_PROGRESS: { label: 'Đang học', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  NOT_STARTED: { label: 'Chưa học', className: 'bg-slate-50 text-slate-500 border-slate-200' },
};

export default function CurriculumPage({ user }) {
  const [selectedMajor, setSelectedMajor] = useState(user?.major || '');
  const [curriculum, setCurriculum] = useState(null);
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [blockFilter, setBlockFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchCurriculumProgress(selectedMajor)
      .then((data) => {
        if (!active) return;
        setCurriculum(data);
        if (!selectedMajor && data.major) {
          setSelectedMajor(data.major);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.message ||
            'Không thể tải dữ liệu chương trình đào tạo.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedMajor]);

  const filteredSemesters = useMemo(() => {
    if (!curriculum?.semesters) return [];

    return curriculum.semesters
      .filter((sem) => semesterFilter === 'ALL' || sem.semester === Number(semesterFilter))
      .map((sem) => ({
        ...sem,
        courses: sem.courses.filter((course) => {
          const matchType = typeFilter === 'ALL' || course.courseType === typeFilter;
          const matchBlock = blockFilter === 'ALL' || course.knowledgeBlock === blockFilter;
          return matchType && matchBlock;
        }),
      }))
      .filter((sem) => sem.courses.length > 0);
  }, [curriculum, semesterFilter, typeFilter, blockFilter]);

  if (loading && !curriculum) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 text-center text-sm text-slate-600">
        Đang tải khung chương trình đào tạo...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Chương trình đào tạo &amp; Tiến độ học tập
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Theo dõi khung môn học HK 1–8 và tiến độ hoàn thành theo 4 khối kiến thức.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="majorSelect" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Ngành học:
            </label>
            <select
              id="majorSelect"
              value={selectedMajor || curriculum?.major || ''}
              onChange={(e) => setSelectedMajor(e.target.value)}
              disabled={loading}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              {(curriculum?.availableMajors || ['Công nghệ thông tin']).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {curriculum && (
          <div className="mt-5 pt-5 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm mb-2">
              <span className="font-medium text-slate-700">
                Tổng tiến độ toàn khóa ({curriculum.major})
              </span>
              <span className="font-bold text-blue-700">
                {curriculum.totalEarnedCredits} / {curriculum.totalRequiredCredits} tín chỉ ({curriculum.overallPercent}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${curriculum.overallPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {curriculum && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {curriculum.knowledgeBlocks.map((block) => {
            const isSelected = blockFilter === block.key;
            return (
              <button
                key={block.key}
                type="button"
                onClick={() =>
                  setBlockFilter((prev) => (prev === block.key ? 'ALL' : block.key))
                }
                className={`text-left rounded-2xl border p-4 transition-all ${
                  isSelected
                    ? 'border-blue-500 bg-blue-50/50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-sm font-bold text-slate-900">{block.label}</span>
                  <span className="text-xs font-semibold text-blue-700">{block.percent}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden mb-2">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${block.percent}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600">
                  {block.earnedCredits}/{block.totalCredits} TC • {block.completedCourses}/{block.totalCourses} môn
                </p>
              </button>
            );
          })}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="semesterFilter" className="text-xs font-medium text-slate-600">
            Học kỳ:
          </label>
          <select
            id="semesterFilter"
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="ALL">Tất cả (HK 1–8)</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={s}>
                Học kỳ {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="typeFilter" className="text-xs font-medium text-slate-600">
            Phân loại:
          </label>
          <select
            id="typeFilter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="ALL">Tất cả</option>
            <option value="REQUIRED">Bắt buộc</option>
            <option value="ELECTIVE">Tự chọn</option>
            <option value="GENERAL">Đại cương</option>
          </select>
        </div>

        {blockFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => setBlockFilter('ALL')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 ml-auto"
          >
            Bỏ lọc khối kiến thức ({KNOWLEDGE_BLOCK_LABELS[blockFilter]})
          </button>
        )}
      </div>

      {filteredSemesters.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Không có học phần nào khớp với bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSemesters.map((sem) => (
            <section
              key={sem.semester}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
            >
              <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">{sem.label}</h2>
                <span className="text-xs font-medium text-slate-600">
                  Đã tích lũy: <strong>{sem.earnedCredits}</strong> / {sem.totalCredits} tín chỉ
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 text-xs text-slate-500 bg-white">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Mã HP</th>
                      <th className="px-5 py-2.5 font-medium">Tên học phần</th>
                      <th className="px-4 py-2.5 font-medium text-center">TC</th>
                      <th className="px-4 py-2.5 font-medium">Loại</th>
                      <th className="px-4 py-2.5 font-medium">Khối kiến thức</th>
                      <th className="px-5 py-2.5 font-medium text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sem.courses.map((course) => {
                      const typeMeta = COURSE_TYPE_BADGES[course.courseType] || COURSE_TYPE_BADGES.REQUIRED;
                      const statusMeta = STATUS_BADGES[course.studentStatus] || STATUS_BADGES.NOT_STARTED;

                      return (
                        <tr key={course.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700">
                            {course.courseCode}
                          </td>
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-900">{course.courseName}</p>
                            {course.prerequisite && (
                              <p className="text-xs text-slate-500 mt-0.5">
                                Tiên quyết: {course.prerequisite}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center font-semibold text-slate-700">
                            {course.credits}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${typeMeta.className}`}
                            >
                              {typeMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {KNOWLEDGE_BLOCK_LABELS[course.knowledgeBlock] || course.knowledgeBlock}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                              {course.letterGrade ? ` (${course.letterGrade})` : ''}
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
