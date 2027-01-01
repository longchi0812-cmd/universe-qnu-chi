import { useEffect, useMemo, useState } from 'react';
import {
  addExamSchedule,
  addScheduleItem,
  deleteExamSchedule,
  deleteScheduleItem,
  fetchScheduleOverview,
  seedSampleSchedule,
} from '../services/scheduleService';

const DAYS = [
  { value: 2, label: 'Thứ 2', short: 'T2' },
  { value: 3, label: 'Thứ 3', short: 'T3' },
  { value: 4, label: 'Thứ 4', short: 'T4' },
  { value: 5, label: 'Thứ 5', short: 'T5' },
  { value: 6, label: 'Thứ 6', short: 'T6' },
  { value: 7, label: 'Thứ 7', short: 'T7' },
  { value: 8, label: 'Chủ nhật', short: 'CN' },
];

const PERIODS = [
  { num: 1, time: '07:00' },
  { num: 2, time: '07:50' },
  { num: 3, time: '08:40' },
  { num: 4, time: '09:40' },
  { num: 5, time: '10:30' },
  { num: 6, time: '11:20' },
  { num: 7, time: '13:00' },
  { num: 8, time: '13:50' },
  { num: 9, time: '14:40' },
  { num: 10, time: '15:40' },
  { num: 11, time: '16:30' },
  { num: 12, time: '17:20' },
];

const COLOR_STYLES = {
  blue: 'bg-blue-50 border-blue-200 text-blue-900',
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  amber: 'bg-amber-50 border-amber-200 text-amber-900',
  purple: 'bg-purple-50 border-purple-200 text-purple-900',
  rose: 'bg-rose-50 border-rose-200 text-rose-900',
  cyan: 'bg-cyan-50 border-cyan-200 text-cyan-900',
};

const INITIAL_SCHEDULE_FORM = {
  courseCode: '',
  courseName: '',
  room: '',
  lecturer: '',
  dayOfWeek: 2,
  startPeriod: 1,
  periodCount: 3,
  color: 'blue',
};

const INITIAL_EXAM_FORM = {
  courseCode: '',
  courseName: '',
  examDate: '',
  startTime: '07:30',
  room: '',
  examFormat: 'Tự luận',
  seatNumber: '',
  note: '',
};

function getExamCountdown(dateStr) {
  const target = new Date(dateStr);
  const today = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { label: 'Đã thi', className: 'bg-slate-100 text-slate-500' };
  if (diffDays === 0) return { label: 'Hôm nay', className: 'bg-red-100 text-red-700' };
  if (diffDays <= 7) return { label: `Còn ${diffDays} ngày`, className: 'bg-amber-100 text-amber-800' };
  return { label: `Còn ${diffDays} ngày`, className: 'bg-emerald-100 text-emerald-700' };
}

export default function SchedulePage() {
  const [scheduleItems, setScheduleItems] = useState([]);
  const [examSchedules, setExamSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleForm, setScheduleForm] = useState(INITIAL_SCHEDULE_FORM);
  const [examForm, setExamForm] = useState(INITIAL_EXAM_FORM);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchScheduleOverview();
      setScheduleItems(data.scheduleItems || []);
      setExamSchedules(data.examSchedules || []);
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tải dữ liệu thời khóa biểu và lịch thi.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const itemsByDay = useMemo(() => {
    const grouped = new Map(DAYS.map((d) => [d.value, []]));
    for (const item of scheduleItems) {
      const list = grouped.get(item.dayOfWeek);
      if (list) list.push(item);
    }
    return grouped;
  }, [scheduleItems]);

  const handleSeed = async () => {
    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const data = await seedSampleSchedule();
      setScheduleItems(data.scheduleItems || []);
      setExamSchedules(data.examSchedules || []);
      setSuccessMsg(data.message || 'Đã nạp dữ liệu mẫu thành công.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể nạp dữ liệu mẫu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSchedule = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const data = await addScheduleItem({
        ...scheduleForm,
        dayOfWeek: Number(scheduleForm.dayOfWeek),
        startPeriod: Number(scheduleForm.startPeriod),
        periodCount: Number(scheduleForm.periodCount),
      });
      setScheduleItems((prev) =>
        [...prev, data.item].sort(
          (a, b) => a.dayOfWeek - b.dayOfWeek || a.startPeriod - b.startPeriod
        )
      );
      setScheduleForm(INITIAL_SCHEDULE_FORM);
      setShowScheduleForm(false);
      setSuccessMsg(data.message || 'Đã thêm môn học vào thời khóa biểu.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể thêm môn học.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSchedule = async (id) => {
    setError('');
    setSuccessMsg('');
    try {
      await deleteScheduleItem(id);
      setScheduleItems((prev) => prev.filter((item) => item.id !== id));
      setSuccessMsg('Đã xóa môn học khỏi thời khóa biểu.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa môn học.');
    }
  };

  const handleAddExam = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const data = await addExamSchedule(examForm);
      setExamSchedules((prev) =>
        [...prev, data.exam].sort(
          (a, b) => new Date(a.examDate) - new Date(b.examDate) || a.startTime.localeCompare(b.startTime)
        )
      );
      setExamForm(INITIAL_EXAM_FORM);
      setSuccessMsg(data.message || 'Đã thêm lịch thi cá nhân.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể thêm lịch thi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExam = async (id) => {
    setError('');
    setSuccessMsg('');
    try {
      await deleteExamSchedule(id);
      setExamSchedules((prev) => prev.filter((exam) => exam.id !== id));
      setSuccessMsg('Đã xóa lịch thi cá nhân.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa lịch thi.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10 text-center text-sm text-slate-600">
        Đang tải thời khóa biểu và lịch thi...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Thời khóa biểu &amp; Lịch thi cá nhân
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Lưới 12 tiết × Thứ 2–Chủ nhật trực quan và quản lý lịch thi cá nhân.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {scheduleItems.length === 0 && (
              <button
                type="button"
                onClick={handleSeed}
                disabled={submitting}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Nạp TKB &amp; Lịch thi mẫu
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowScheduleForm((prev) => !prev)}
              className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {showScheduleForm ? 'Đóng form thêm môn' : '+ Thêm môn vào TKB'}
            </button>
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

        {successMsg && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {successMsg}
          </div>
        )}

        {showScheduleForm && (
          <form
            onSubmit={handleAddSchedule}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <input
              type="text"
              placeholder="Mã HP (vd: IT3080) *"
              value={scheduleForm.courseCode}
              onChange={(e) => setScheduleForm((p) => ({ ...p, courseCode: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Tên môn học *"
              value={scheduleForm.courseName}
              onChange={(e) => setScheduleForm((p) => ({ ...p, courseName: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Phòng học (vd: A2.301) *"
              value={scheduleForm.room}
              onChange={(e) => setScheduleForm((p) => ({ ...p, room: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Giảng viên"
              value={scheduleForm.lecturer}
              onChange={(e) => setScheduleForm((p) => ({ ...p, lecturer: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={scheduleForm.dayOfWeek}
              onChange={(e) => setScheduleForm((p) => ({ ...p, dayOfWeek: Number(e.target.value) }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {DAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
            <select
              value={scheduleForm.startPeriod}
              onChange={(e) => setScheduleForm((p) => ({ ...p, startPeriod: Number(e.target.value) }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {PERIODS.map((p) => (
                <option key={p.num} value={p.num}>
                  Bắt đầu: Tiết {p.num} ({p.time})
                </option>
              ))}
            </select>
            <select
              value={scheduleForm.periodCount}
              onChange={(e) => setScheduleForm((p) => ({ ...p, periodCount: Number(e.target.value) }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {[1, 2, 3, 4, 5].map((cnt) => (
                <option key={cnt} value={cnt}>
                  Số tiết: {cnt} tiết
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={scheduleForm.color}
                onChange={(e) => setScheduleForm((p) => ({ ...p, color: e.target.value }))}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="blue">Xanh dương</option>
                <option value="emerald">Xanh lá</option>
                <option value="purple">Tím</option>
                <option value="amber">Vàng cam</option>
                <option value="cyan">Xanh ngọc</option>
                <option value="rose">Hồng</option>
              </select>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                Lưu
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Desktop Grid: 12 periods x Mon-Sun */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <div
            className="min-w-[820px] grid grid-cols-[76px_repeat(7,minmax(0,1fr))] relative"
            style={{ gridTemplateRows: '44px repeat(12, 46px)' }}
          >
            {/* Header row */}
            <div className="bg-slate-50 border-b border-r border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
              Tiết
            </div>
            {DAYS.map((day) => (
              <div
                key={day.value}
                className="bg-slate-50 border-b border-r last:border-r-0 border-slate-200 flex items-center justify-center text-xs font-bold text-slate-800"
              >
                {day.label}
              </div>
            ))}

            {/* Background cells */}
            {PERIODS.map((period) => (
              <div key={`row-${period.num}`} className="contents">
                <div
                  className="border-b border-r border-slate-200 px-1 flex flex-col items-center justify-center bg-slate-50/50"
                  style={{ gridColumn: 1, gridRow: period.num + 1 }}
                >
                  <span className="text-xs font-bold text-slate-700">T{period.num}</span>
                  <span className="text-[10px] text-slate-400">{period.time}</span>
                </div>
                {DAYS.map((day, dayIdx) => (
                  <div
                    key={`cell-${period.num}-${day.value}`}
                    className="border-b border-r last:border-r-0 border-slate-100"
                    style={{ gridColumn: dayIdx + 2, gridRow: period.num + 1 }}
                  />
                ))}
              </div>
            ))}

            {/* Scheduled blocks */}
            {scheduleItems.map((item) => {
              const colorClass = COLOR_STYLES[item.color] || COLOR_STYLES.blue;
              const endPeriod = item.startPeriod + item.periodCount - 1;
              return (
                <div
                  key={item.id}
                  style={{
                    gridColumn: item.dayOfWeek,
                    gridRow: `${item.startPeriod + 1} / ${endPeriod + 2}`,
                  }}
                  className={`m-1 rounded-xl border p-2 flex flex-col justify-between shadow-xs overflow-hidden ${colorClass}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-mono text-[10px] font-bold opacity-80">
                        {item.courseCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(item.id)}
                        title="Xóa môn khỏi TKB"
                        className="text-[11px] leading-none opacity-60 hover:opacity-100 font-bold"
                      >
                        ×
                      </button>
                    </div>
                    <p className="text-xs font-bold leading-snug line-clamp-2 mt-0.5">
                      {item.courseName}
                    </p>
                  </div>
                  <div className="text-[11px] opacity-85 space-y-0.5">
                    <p className="font-medium">
                      Phòng: {item.room} • T{item.startPeriod}–{endPeriod}
                    </p>
                    {item.lecturer && <p className="truncate">{item.lecturer}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile View: Day cards */}
      <div className="md:hidden space-y-3">
        {DAYS.map((day) => {
          const dayItems = itemsByDay.get(day.value) || [];
          return (
            <div
              key={day.value}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
            >
              <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">{day.label}</h2>
                <span className="text-xs text-slate-500">{dayItems.length} môn</span>
              </div>
              {dayItems.length === 0 ? (
                <p className="px-4 py-3 text-xs text-slate-400">Không có lịch học.</p>
              ) : (
                <div className="p-3 space-y-2">
                  {dayItems.map((item) => {
                    const colorClass = COLOR_STYLES[item.color] || COLOR_STYLES.blue;
                    const endPeriod = item.startPeriod + item.periodCount - 1;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3 flex items-start justify-between gap-2 ${colorClass}`}
                      >
                        <div>
                          <p className="text-xs font-mono font-bold">
                            {item.courseCode} • Tiết {item.startPeriod}–{endPeriod}
                          </p>
                          <p className="text-sm font-bold mt-0.5">{item.courseName}</p>
                          <p className="text-xs mt-1">
                            Phòng: <strong>{item.room}</strong>
                            {item.lecturer ? ` • ${item.lecturer}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(item.id)}
                          className="text-xs font-semibold text-red-600 hover:text-red-700"
                        >
                          Xóa
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Personal Exam Schedule Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Quản lý lịch thi cá nhân</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Thêm ngày thi, giờ thi, phòng thi và số báo danh để theo dõi nhắc lịch.
          </p>
        </div>

        <form
          onSubmit={handleAddExam}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4"
        >
          <input
            type="text"
            placeholder="Mã học phần *"
            value={examForm.courseCode}
            onChange={(e) => setExamForm((p) => ({ ...p, courseCode: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Tên môn thi *"
            value={examForm.courseName}
            onChange={(e) => setExamForm((p) => ({ ...p, courseName: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={examForm.examDate}
            onChange={(e) => setExamForm((p) => ({ ...p, examDate: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="time"
            value={examForm.startTime}
            onChange={(e) => setExamForm((p) => ({ ...p, startTime: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Phòng thi (vd: Hội trường A1) *"
            value={examForm.room}
            onChange={(e) => setExamForm((p) => ({ ...p, room: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <select
            value={examForm.examFormat}
            onChange={(e) => setExamForm((p) => ({ ...p, examFormat: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="Tự luận">Tự luận</option>
            <option value="Trắc nghiệm">Trắc nghiệm</option>
            <option value="Thực hành">Thực hành</option>
            <option value="Vấn đáp">Vấn đáp</option>
          </select>
          <input
            type="text"
            placeholder="Số báo danh / Ghi chú"
            value={examForm.seatNumber}
            onChange={(e) => setExamForm((p) => ({ ...p, seatNumber: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            + Thêm lịch thi
          </button>
        </form>

        {examSchedules.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-4">
            Chưa có lịch thi nào. Hãy thêm lịch thi cá nhân ở biểu mẫu trên.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {examSchedules.map((exam) => {
              const countdown = getExamCountdown(exam.examDate);
              const dateDisplay = new Date(exam.examDate).toLocaleDateString('vi-VN');
              return (
                <div
                  key={exam.id}
                  className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3 hover:border-slate-300"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">
                        {exam.courseCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${countdown.className}`}
                      >
                        {countdown.label}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{exam.courseName}</h3>
                    <p className="text-xs text-slate-600">
                      Ngày <strong>{dateDisplay}</strong> • Giờ <strong>{exam.startTime}</strong> • Phòng{' '}
                      <strong>{exam.room}</strong>
                    </p>
                    <p className="text-xs text-slate-500">
                      Hình thức: {exam.examFormat}
                      {exam.seatNumber ? ` • SBD/Ghi chú: ${exam.seatNumber}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteExam(exam.id)}
                    className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Xóa
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
