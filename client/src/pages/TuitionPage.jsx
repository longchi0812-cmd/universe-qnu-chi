import { useEffect, useState } from 'react';
import { fetchTuitionOverview, payTuitionWithUc } from '../services/tuitionService';

const STATUS_META = {
  PAID: { label: 'Đã đóng đủ', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PARTIAL: { label: 'Đóng một phần', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  UNPAID: { label: 'Chưa đóng', className: 'bg-red-50 text-red-700 border-red-200' },
};

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} đ`;
}

export default function TuitionPage({ onBalanceUpdated }) {
  const [data, setData] = useState(null);
  const [partialInputs, setPartialInputs] = useState({});
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchTuitionOverview()
      .then((res) => {
        if (!active) return;
        setData(res);
        if (onBalanceUpdated && typeof res.ucBalance === 'number') {
          onBalanceUpdated(res.ucBalance);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.message || 'Không thể tải dữ liệu học phí.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handlePay = async (invoiceId, customUc) => {
    setPayingId(invoiceId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await payTuitionWithUc({
        invoiceId,
        ucAmount: customUc !== undefined && customUc !== '' ? Number(customUc) : undefined,
      });
      setData(res);
      setPartialInputs((prev) => ({ ...prev, [invoiceId]: '' }));
      setSuccessMsg(res.message || 'Thanh toán học phí thành công!');
      if (onBalanceUpdated && typeof res.ucBalance === 'number') {
        onBalanceUpdated(res.ucBalance);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể thanh toán học phí bằng ví UC.'
      );
    } finally {
      setPayingId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 text-center text-sm text-slate-600">
        Đang tải thông tin công nợ học phí...
      </div>
    );
  }

  const summary = data?.summary || { totalVnd: 0, paidVnd: 0, debtVnd: 0 };
  const invoices = data?.invoices || [];
  const ledger = data?.ledger || [];
  const ucBalance = data?.ucBalance ?? 0;
  const rate = data?.rateVndPerUc ?? 10000;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Quản lý &amp; Đóng học phí bằng UC
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Theo dõi công nợ từng kỳ và thanh toán trực tiếp bằng ví xu UC (1 UC ={' '}
              <strong>{rate.toLocaleString('vi-VN')} VNĐ</strong>).
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-right">
            <p className="text-[11px] font-medium text-amber-800">Số dư ví UC khả dụng</p>
            <p className="text-lg font-bold text-amber-700">
              {ucBalance} UC{' '}
              <span className="text-xs font-medium text-amber-600">
                ({formatVnd(ucBalance * rate)})
              </span>
            </p>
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
      </div>

      {/* 3 Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Tổng học phí</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{formatVnd(summary.totalVnd)}</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Đã nộp</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatVnd(summary.paidVnd)}</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Còn nợ</p>
          <p className="text-xl font-bold text-red-600 mt-1">{formatVnd(summary.debtVnd)}</p>
        </div>
      </div>

      {/* Invoices List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Công nợ học phí theo kỳ</h2>
          <span className="text-xs text-slate-500">{invoices.length} hóa đơn</span>
        </div>

        <div className="divide-y divide-slate-100">
          {invoices.map((inv) => {
            const statusInfo = STATUS_META[inv.status] || STATUS_META.UNPAID;
            const isPaying = payingId === inv.id;
            const dueDisplay = new Date(inv.dueDate).toLocaleDateString('vi-VN');
            const customUcValue = partialInputs[inv.id] ?? '';

            return (
              <div
                key={inv.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{inv.semester}</span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </span>
                    <span className="text-xs text-slate-400">Hạn nộp: {dueDisplay}</span>
                  </div>
                  <p className="text-xs text-slate-600">{inv.description}</p>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs">
                    <span className="text-slate-600">
                      Tổng: <strong>{formatVnd(inv.totalAmountVnd)}</strong>
                    </span>
                    <span className="text-emerald-700">
                      Đã nộp: <strong>{formatVnd(inv.paidAmountVnd)}</strong>
                    </span>
                    <span className="text-red-600">
                      Còn nợ: <strong>{formatVnd(inv.remainingAmountVnd)}</strong>
                      {inv.remainingAmountVnd > 0 ? ` (~${inv.requiredUc} UC)` : ''}
                    </span>
                  </div>
                </div>

                {inv.remainingAmountVnd > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={inv.requiredUc}
                      value={customUcValue}
                      onChange={(e) =>
                        setPartialInputs((prev) => ({ ...prev, [inv.id]: e.target.value }))
                      }
                      placeholder={`Số UC (mặc định ${inv.requiredUc})`}
                      className="w-44 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handlePay(inv.id, customUcValue)}
                      disabled={isPaying}
                      className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {isPaying
                        ? 'Đang thanh toán...'
                        : customUcValue
                        ? `Đóng ${customUcValue} UC`
                        : `Đóng đủ (${inv.requiredUc} UC)`}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* UC Ledger History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Sổ cái giao dịch ví UC</h2>
          <span className="text-xs text-slate-500">{ledger.length} giao dịch gần nhất</span>
        </div>

        {ledger.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            Chưa có giao dịch thanh toán học phí nào được ghi nhận trên sổ cái.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-xs text-slate-500 bg-white">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Thời gian</th>
                  <th className="px-4 py-2.5 font-medium">Nội dung giao dịch</th>
                  <th className="px-4 py-2.5 font-medium text-right">Biến động</th>
                  <th className="px-5 py-2.5 font-medium text-right">Số dư sau GD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(entry.createdAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3 text-slate-800 font-medium">
                      {entry.description}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold whitespace-nowrap ${
                        entry.amountUc < 0 ? 'text-red-600' : 'text-emerald-600'
                      }`}
                    >
                      {entry.amountUc > 0 ? `+${entry.amountUc}` : entry.amountUc} UC
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                      {entry.balanceAfter} UC
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
