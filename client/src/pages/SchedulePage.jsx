import { useEffect, useMemo, useState } from 'react';
import {
  deleteExamSchedule,
  deleteScheduleItem,
  fetchScheduleOverview,
} from '../services/scheduleService';

const DAYS = [
  { value: 2, label: 'Thứ 2' },
  { value: 3, label: 'Thứ 3' },
  { value: 4, label: 'Thứ 4' },
  { value: 5, label: 'Thứ 5' },
  { value: 6, label: 'Thứ 6' },
  { value: 7, label: 'Thứ 7' },
  { value: 8, label: 'Chủ nhật' },
];

const SESSIONS = [
  { key: 'morning', label: 'Sáng', minP: 1, maxP: 5 },
  { key: 'afternoon', label: 'Chiều', minP: 6, maxP: 10 },
  { key: 'evening', label: 'Tối', minP: 11, maxP: 12 },
];

const COLOR_STYLES = {
  blue: 'bg-sky-50 border-sky-200 text-sky-950',
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-950',
  amber: 'bg-amber-50 border-amber-200 text-amber-950',
  purple: 'bg-purple-50 border-purple-200 text-purple-950',
  rose: 'bg-rose-50 border-rose-200 text-rose-950',
  cyan: 'bg-cyan-50 border-cyan-200 text-cyan-950',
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
  const [weeks, setWeeks] = useState([]);
  const [selectedWeek, setSelectedWeek] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchScheduleOverview()
      .then((data) => {
        if (!active) return;
        const items = data.scheduleItems || [];
        const weekList = data.weeks || [];
        setScheduleItems(items);
        setExamSchedules(data.examSchedules || []);
        setWeeks(weekList);
        if (weekList.length > 0) {
          setSelectedWeek(weekList[0]);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.message || 'Không thể tải dữ liệu thời khóa biểu và lịch thi.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleItems = useMemo(() => {
    if (!selectedWeek) return scheduleItems;
    return scheduleItems.filter(
      (item) => item.weekLabel === selectedWeek || !item.weekLabel
    );
  }, [scheduleItems, selectedWeek]);

  const itemsByDay = useMemo(() => {
    const grouped = new Map(DAYS.map((d) => [d.value, []]));
    for (const item of visibleItems) {
      const list = grouped.get(item.dayOfWeek);
      if (list) list.push(item);
    }
    return grouped;
  }, [visibleItems]);

  const currentWeekIdx = weeks.indexOf(selectedWeek);

  const handlePrevWeek = () => {
    if (currentWeekIdx > 0) {
      setSelectedWeek(weeks[currentWeekIdx - 1]);
    }
  };

  const handleNextWeek = () => {
    if (currentWeekIdx >= 0 && currentWeekIdx < weeks.length - 1) {
      setSelectedWeek(weeks[currentWeekIdx + 1]);
    }
  };

  const handleDeleteSchedule = async (id) => {
    setError('');
    try {
      await deleteScheduleItem(id);
      setScheduleItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể xóa môn học.');
    }
  };

  const handleDeleteExam = async (id) => {
    setError('');
    try {
      await deleteExamSchedule(id);
      setExamSchedules((prev) => prev.filter((exam) => exam.id !== id));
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
              Thời khóa biểu &amp; Lịch thi
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Lịch học phân theo tuần (Sáng / Chiều / Tối) và lịch thi đồng bộ từ cổng QNU.
            </p>
          </div>

          {weeks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Tuần:</span>
              <button
                type="button"
                onClick={handlePrevWeek}
                disabled={currentWeekIdx <= 0}
                className="rounded-lg bg-blue-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-40"
              >
                &lt;
              </button>
              <select
                value={selectedWeek}
                onChange={(e) => setSelectedWeek(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
              >
                {weeks.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleNextWeek}
                disabled={currentWeekIdx < 0 || currentWeekIdx >= weeks.length - 1}
                className="rounded-lg bg-blue-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-40"
              >
                &gt;
              </button>
            </div>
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
      </div>

      {/* Desktop View: QNU Session Table (Sáng / Chiều / Tối) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-blue-900 text-white">
                <th className="w-20 border border-blue-800 px-3 py-3 text-center font-bold">
                  Buổi
                </th>
                {DAYS.map((day) => (
                  <th
                    key={day.value}
                    className="border border-blue-800 px-2 py-3 text-center font-bold"
                  >
                    {day.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SESSIONS.map((session) => (
                <tr key={session.key} className="align-top">
                  <td className="border border-slate-200 bg-slate-50 px-3 py-4 text-center font-bold text-slate-700 align-middle">
                    {session.label}
                  </td>
                  {DAYS.map((day) => {
                    const slotItems = (itemsByDay.get(day.value) || []).filter(
                      (it) => it.startPeriod >= session.minP && it.startPeriod <= session.maxP
                    );
                    return (
                      <td
                        key={`${session.key}-${day.value}`}
                        className="border border-slate-200 p-1.5 min-w-[125px] bg-white"
                      >
                        <div className="space-y-1.5">
                          {slotItems.map((item) => {
                            const endPeriod = item.startPeriod + item.periodCount - 1;
                            const colorClass = COLOR_STYLES[item.color] || COLOR_STYLES.blue;
                            return (
                              <div
                                key={item.id}
                                className={`rounded-lg border p-2 text-center shadow-2xs relative group ${colorClass}`}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSchedule(item.id)}
                                  title="Xóa môn khỏi TKB"
                                  className="absolute top-1 right-1.5 text-xs font-bold opacity-0 group-hover:opacity-80 hover:opacity-100"
                                >
                                  ×
                                </button>
                                <p className="font-bold leading-snug">
                                  -Môn: {item.courseName} ({item.courseCode})
                                </p>
                                <p className="mt-0.5">
                                  -Tiết: {item.startPeriod}→{endPeriod}
                                </p>
                                <p>-Phòng: {item.room}</p>
                                {item.lecturer && <p>-GV: {item.lecturer}</p>}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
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
                            {item.courseCode} • Tiết {item.startPeriod}→{endPeriod}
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

      {/* Exam Schedule Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Lịch thi</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Danh sách lịch thi được đồng bộ từ cổng thông tin QNU.
          </p>
        </div>

        {examSchedules.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-4">
            Chưa có lịch thi nào. Hãy đồng bộ từ tab Đồng bộ QNU &amp; Classroom.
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
                      {exam.note ? ` • ${exam.note}` : ''}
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
