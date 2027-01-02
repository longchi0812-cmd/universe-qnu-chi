import { useEffect, useState } from 'react';
import {
  getAdminGradeRecords,
  importGradesBatch,
} from '../services/adminService';

const EMPTY_GRADE_ROW = () => ({
  studentId: '',
  courseCode: '',
  courseName: '',
  credits: '3',
  semester: 'HK1 2026-2027',
  attendanceScore: '8.5',
  midtermScore: '8.0',
  finalScore: '8.0',
  isCurrentTerm: true,
});

function previewGrade(cc, gk, ck) {
  const a = Number(cc);
  const b = Number(gk);
  const c = Number(ck);
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) {
    return null;
  }
  const score10 = Number((a * 0.1 + b * 0.3 + c * 0.6).toFixed(1));
  let score4 = 0.0;
  let letter = 'F';
  if (score10 >= 8.5) {
    score4 = 4.0;
    letter = 'A';
  } else if (score10 >= 8.0) {
    score4 = 3.5;
    letter = 'B+';
  } else if (score10 >= 7.0) {
    score4 = 3.0;
    letter = 'B';
  } else if (score10 >= 6.5) {
    score4 = 2.5;
    letter = 'C+';
  } else if (score10 >= 5.5) {
    score4 = 2.0;
    letter = 'C';
  } else if (score10 >= 5.0) {
    score4 = 1.5;
    letter = 'D+';
  } else if (score10 >= 4.0) {
    score4 = 1.0;
    letter = 'D';
  }
  return {
    score10,
    score4,
    letter,
    passed: score10 >= 4.0,
  };
}

export default function AdminGradesImportTab({ onNotifyError, onNotifySuccess }) {
  const [rows, setRows] = useState([EMPTY_GRADE_ROW()]);
  const [records, setRecords] = useState([]);
  const [csvText, setCsvText] = useState('');
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  const loadRecords = async () => {
    try {
      const data = await getAdminGradeRecords();
      setRecords(data.records || []);
    } catch (err) {
      onNotifyError(
        err?.response?.data?.message || 'Không thể tải danh sách điểm.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const handleRowChange = (idx, field, value) => {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const parseCsvToRows = (text) => {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      onNotifyError('Nội dung CSV đang trống.');
      return;
    }

    const parsed = [];
    for (const line of lines) {
      if (line.toLowerCase().startsWith('studentid,')) continue;
      const parts = line.split(',').map((p) => p.trim());
      if (parts.length < 8) {
        onNotifyError(
          'Mỗi dòng CSV cần đúng 8 cột: studentId,courseCode,courseName,credits,semester,CC,GK,CK'
        );
        return;
      }
      parsed.push({
        studentId: parts[0],
        courseCode: parts[1],
        courseName: parts[2],
        credits: parts[3],
        semester: parts[4],
        attendanceScore: parts[5],
        midtermScore: parts[6],
        finalScore: parts[7],
        isCurrentTerm: true,
      });
    }

    if (parsed.length > 0) {
      setRows(parsed);
      onNotifySuccess(`Đã nạp ${parsed.length} dòng từ CSV vào bảng xem trước.`);
    }
  };

  const handleCsvFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setCsvText(content);
      parseCsvToRows(content);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleFillSample = () => {
    setRows([
      {
        studentId: '4751190008',
        courseCode: 'IT3310',
        courseName: 'Học máy ứng dụng',
        credits: '3',
        semester: 'HK1 2026-2027',
        attendanceScore: '9.0',
        midtermScore: '8.5',
        finalScore: '8.5',
        isCurrentTerm: true,
      },
      {
        studentId: '4751190008',
        courseCode: 'IT3320',
        courseName: 'Xử lý ảnh số',
        credits: '3',
        semester: 'HK1 2026-2027',
        attendanceScore: '4.0',
        midtermScore: '3.5',
        finalScore: '3.0',
        isCurrentTerm: true,
      },
    ]);
  };

  const handleImport = async (e) => {
    e.preventDefault();
    onNotifyError('');
    onNotifySuccess('');
    setImporting(true);
    try {
      const data = await importGradesBatch(rows);
      onNotifySuccess(data.message);
      await loadRecords();
    } catch (err) {
      onNotifyError(
        err?.response?.data?.message || 'Không thể import danh sách điểm.'
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Nhập điểm thi hàng loạt (CC 10% • GK 30% • CK 60%)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hệ thống tự động tính điểm hệ 10, quy đổi hệ 4, điểm chữ và trạng thái Đạt / Không đạt.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              Chọn file CSV
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFile}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleFillSample}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              Điền dữ liệu mẫu
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            Hoặc dán nhanh dữ liệu CSV (cột: <code>MSSV,MãHP,TênHP,TC,HọcKỳ,CC,GK,CK</code>):
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="4751190008,IT3310,Học máy ứng dụng,3,HK1 2026-2027,9.0,8.5,8.5"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => parseCsvToRows(csvText)}
              className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900 self-start"
            >
              Nạp từ CSV
            </button>
          </div>
        </div>

        <form onSubmit={handleImport} className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2">MSSV *</th>
                  <th className="py-2 pr-2">Mã HP *</th>
                  <th className="py-2 pr-2">Tên học phần *</th>
                  <th className="py-2 pr-2 w-14">TC</th>
                  <th className="py-2 pr-2">Học kỳ *</th>
                  <th className="py-2 pr-2 w-16">CC</th>
                  <th className="py-2 pr-2 w-16">GK</th>
                  <th className="py-2 pr-2 w-16">CK</th>
                  <th className="py-2 pr-2">Xem trước</th>
                  <th className="py-2">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => {
                  const preview = previewGrade(
                    r.attendanceScore,
                    r.midtermScore,
                    r.finalScore
                  );
                  return (
                    <tr key={idx}>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={r.studentId}
                          onChange={(e) =>
                            handleRowChange(idx, 'studentId', e.target.value)
                          }
                          placeholder="4751190008"
                          className="w-28 rounded border border-slate-300 px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={r.courseCode}
                          onChange={(e) =>
                            handleRowChange(idx, 'courseCode', e.target.value)
                          }
                          placeholder="IT3310"
                          className="w-20 rounded border border-slate-300 px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={r.courseName}
                          onChange={(e) =>
                            handleRowChange(idx, 'courseName', e.target.value)
                          }
                          placeholder="Tên học phần"
                          className="w-36 rounded border border-slate-300 px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={r.credits}
                          onChange={(e) =>
                            handleRowChange(idx, 'credits', e.target.value)
                          }
                          className="w-14 rounded border border-slate-300 px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={r.semester}
                          onChange={(e) =>
                            handleRowChange(idx, 'semester', e.target.value)
                          }
                          className="w-28 rounded border border-slate-300 px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          value={r.attendanceScore}
                          onChange={(e) =>
                            handleRowChange(idx, 'attendanceScore', e.target.value)
                          }
                          className="w-16 rounded border border-slate-300 px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          value={r.midtermScore}
                          onChange={(e) =>
                            handleRowChange(idx, 'midtermScore', e.target.value)
                          }
                          className="w-16 rounded border border-slate-300 px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          value={r.finalScore}
                          onChange={(e) =>
                            handleRowChange(idx, 'finalScore', e.target.value)
                          }
                          className="w-16 rounded border border-slate-300 px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap">
                        {preview ? (
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 font-semibold ${
                              preview.passed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {preview.score10} ({preview.score4}/{preview.letter}) •{' '}
                            {preview.passed ? 'Đạt' : 'Không đạt'}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2">
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRows((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-red-600 font-semibold hover:text-red-700"
                          >
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, EMPTY_GRADE_ROW()])}
              className="rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
            >
              + Thêm dòng điểm
            </button>

            <button
              type="submit"
              disabled={importing}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {importing ? 'Đang import điểm...' : `Import ${rows.length} dòng điểm`}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900">
          Bảng điểm đã lưu gần đây ({records.length})
        </h3>
        {loading ? (
          <p className="text-xs text-slate-500">Đang tải bảng điểm...</p>
        ) : records.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có bản ghi điểm nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Sinh viên</th>
                  <th className="py-2 pr-3">Học phần</th>
                  <th className="py-2 pr-3">CC / GK / CK</th>
                  <th className="py-2 pr-3">Hệ 10</th>
                  <th className="py-2 pr-3">Hệ 4 / Chữ</th>
                  <th className="py-2">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => {
                  const passed = rec.status !== 'FAILED' && (rec.score10 ?? 0) >= 4;
                  return (
                    <tr key={rec.id}>
                      <td className="py-2 pr-3">
                        <p className="font-semibold text-slate-900">
                          {rec.user?.fullName}
                        </p>
                        <p className="text-slate-500 font-mono">
                          {rec.user?.studentId || '—'}
                        </p>
                      </td>
                      <td className="py-2 pr-3">
                        <p className="font-medium text-slate-900">
                          {rec.courseCode} - {rec.courseName}
                        </p>
                        <p className="text-slate-400">
                          {rec.semester} • {rec.credits} TC
                        </p>
                      </td>
                      <td className="py-2 pr-3 text-slate-700">
                        {rec.attendanceScore ?? '—'} / {rec.midtermScore ?? '—'} /{' '}
                        {rec.finalScore ?? '—'}
                      </td>
                      <td className="py-2 pr-3 font-bold text-slate-900">
                        {rec.score10 ?? '—'}
                      </td>
                      <td className="py-2 pr-3 font-semibold text-blue-600">
                        {rec.score4 ?? '—'} ({rec.letterGrade ?? '—'})
                      </td>
                      <td className="py-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            passed
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {rec.status === 'IN_PROGRESS'
                            ? 'Đang học'
                            : passed
                            ? 'Đạt'
                            : 'Không đạt'}
                        </span>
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
