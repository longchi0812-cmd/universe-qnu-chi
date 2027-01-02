import { useEffect, useState } from 'react';
import {
  fetchSyncOverview,
  syncGoogleClassroom,
  syncQnuPortal,
  triggerDailyReminders,
} from '../services/syncService';

export default function SyncPage() {
  const [assignments, setAssignments] = useState([]);
  const [logs, setLogs] = useState([]);
  const [cronSchedule, setCronSchedule] = useState(['00:00 hằng ngày', '06:00 hằng ngày']);

  const [portalForm, setPortalForm] = useState({
    portalUrl: 'https://daotao.qnu.edu.vn/login',
    portalUsername: '',
    portalPassword: '',
    useDemoFallback: false,
  });
  const [hasClassroomRefreshToken, setHasClassroomRefreshToken] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const syncData = (data) => {
    setAssignments(data.assignments || []);
    setLogs(data.logs || []);
    if (data.cronSchedule?.length) setCronSchedule(data.cronSchedule);
    if (data.defaultPortalUrl) {
      setPortalForm((p) => ({ ...p, portalUrl: data.defaultPortalUrl }));
    }
    setHasClassroomRefreshToken(Boolean(data.hasClassroomRefreshToken));
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchSyncOverview()
      .then((data) => {
        if (!active) return;
        syncData(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải dữ liệu đồng bộ.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSyncPortal = async (e) => {
    e.preventDefault();
    setBusyAction('portal');
    setError('');
    setSuccessMsg('');
    try {
      const res = await syncQnuPortal(portalForm);
      syncData(res);
      setPortalForm((p) => ({ ...p, portalPassword: '' }));
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đồng bộ cổng thông tin QNU.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSyncClassroom = async () => {
    setBusyAction('classroom');
    setError('');
    setSuccessMsg('');
    try {
      const res = await syncGoogleClassroom({ useDemoFallback: false });
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đồng bộ Google Classroom.');
    } finally {
      setBusyAction('');
    }
  };

  const handleRunReminders = async () => {
    setBusyAction('cron');
    setError('');
    setSuccessMsg('');
    try {
      const res = await triggerDailyReminders();
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể chạy nhắc lịch.');
    } finally {
      setBusyAction('');
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 text-center text-sm text-slate-600">
        Đang tải cấu hình đồng bộ QNU &amp; Google Classroom...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Đồng bộ Cổng QNU &amp; Google Classroom
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Tự động thu thập TKB &amp; điểm bằng Playwright, đồng bộ bài tập Classroom và chạy Cron Job nhắc lịch ({cronSchedule.join(' & ')}).
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunReminders}
            disabled={busyAction === 'cron'}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busyAction === 'cron' ? 'Đang chạy...' : 'Chạy nhắc lịch ngay (Test Cron)'}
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* QNU Portal Playwright Sync */}
        <form
          onSubmit={handleSyncPortal}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900">
              1. Đồng bộ Cổng thông tin QNU (Playwright)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mật khẩu cổng trường chỉ dùng tức thời để đăng nhập, không lưu vào cơ sở dữ liệu.
            </p>
          </div>

          <input
            type="url"
            value={portalForm.portalUrl}
            onChange={(e) => setPortalForm((p) => ({ ...p, portalUrl: e.target.value }))}
            placeholder="URL Cổng đào tạo QNU"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={portalForm.portalUsername}
            onChange={(e) => setPortalForm((p) => ({ ...p, portalUsername: e.target.value }))}
            placeholder="Mã sinh viên cổng QNU"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            value={portalForm.portalPassword}
            onChange={(e) => setPortalForm((p) => ({ ...p, portalPassword: e.target.value }))}
            placeholder="Mật khẩu cổng QNU"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busyAction === 'portal'}
            className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busyAction === 'portal'
              ? 'Đang thu thập dữ liệu...'
              : 'Đồng bộ TKB, Bảng điểm & Lịch thi QNU'}
          </button>
        </form>

        {/* Google Classroom Sync */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 flex flex-col justify-between">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              2. Đồng bộ Google Classroom
            </h2>
            <p className="text-xs text-slate-500">
              {hasClassroomRefreshToken
                ? 'Đã kết nối Google Classroom (GOOGLE_CLASSROOM_REFRESH_TOKEN trong server/.env). Bấm nút bên dưới để đồng bộ danh sách bài tập mới nhất.'
                : 'Chưa cấu hình GOOGLE_CLASSROOM_REFRESH_TOKEN trong server/.env.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSyncClassroom}
            disabled={busyAction === 'classroom' || !hasClassroomRefreshToken}
            className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {busyAction === 'classroom'
              ? 'Đang đồng bộ Classroom...'
              : 'Đồng bộ Classroom ngay (1 chạm)'}
          </button>
        </div>
      </div>

      {/* Synced Classroom Assignments */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Bài tập Google Classroom đã đồng bộ ({assignments.length})
          </h2>
        </div>
        {assignments.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            Chưa có bài tập nào. Hãy bấm đồng bộ Google Classroom ở trên.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {assignments.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-semibold text-blue-700">{item.courseName}</p>
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">
                    Hạn nộp:{' '}
                    <strong>
                      {item.dueDate
                        ? new Date(item.dueDate).toLocaleString('vi-VN')
                        : 'Không giới hạn'}
                    </strong>
                  </p>
                </div>
                {item.linkUrl && (
                  <a
                    href={item.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    Mở Classroom ↗
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sync & Cron Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Nhật ký đồng bộ &amp; Cron Job ({logs.length})
          </h2>
        </div>
        {logs.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">Chưa có nhật ký nào.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-slate-700 mr-2">
                    [{log.source}]
                  </span>
                  <span className="text-slate-700">{log.summary}</span>
                </div>
                <span className="text-slate-400">
                  {new Date(log.createdAt).toLocaleString('vi-VN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
