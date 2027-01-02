import { useEffect, useState } from 'react';
import {
  depositUc,
  getCryptoLedger,
  getWalletSummary,
  transferUc,
  withdrawUc,
} from '../services/walletService';

const TYPE_LABELS = {
  DEPOSIT: { label: 'Nạp xu UC', badge: 'bg-emerald-50 text-emerald-700' },
  WITHDRAW: { label: 'Rút xu UC', badge: 'bg-rose-50 text-rose-700' },
  TRANSFER_OUT: { label: 'Chuyển xu đi', badge: 'bg-amber-50 text-amber-700' },
  TRANSFER_IN: { label: 'Nhận chuyển xu', badge: 'bg-emerald-50 text-emerald-700' },
  TUITION_PAYMENT: { label: 'Đóng học phí', badge: 'bg-indigo-50 text-indigo-700' },
  CARPOOL_ESCROW: { label: 'Khóa UC đi chung', badge: 'bg-amber-50 text-amber-700' },
  CARPOOL_PAYOUT: { label: 'Giải ngân đi chung', badge: 'bg-emerald-50 text-emerald-700' },
  ERRAND_ESCROW: { label: 'Khóa UC nhờ đi hộ', badge: 'bg-amber-50 text-amber-700' },
  ERRAND_PAYOUT: { label: 'Giải ngân đi hộ', badge: 'bg-emerald-50 text-emerald-700' },
  ERRAND_REFUND: { label: 'Hoàn UC đi hộ', badge: 'bg-blue-50 text-blue-700' },
  MARKET_PURCHASE: { label: 'Khóa UC chợ TL', badge: 'bg-amber-50 text-amber-700' },
  MARKET_SALE: { label: 'Giải ngân chợ TL', badge: 'bg-emerald-50 text-emerald-700' },
  SECONDHAND_BUY: { label: 'Mua đồ cũ', badge: 'bg-rose-50 text-rose-700' },
  SECONDHAND_SELL: { label: 'Bán đồ cũ', badge: 'bg-emerald-50 text-emerald-700' },
  TRADE_TOPUP_OUT: { label: 'Bù UC trao đổi', badge: 'bg-amber-50 text-amber-700' },
  TRADE_TOPUP_IN: { label: 'Nhận bù trao đổi', badge: 'bg-emerald-50 text-emerald-700' },
};

function shortHash(hash) {
  if (!hash) return 'Chưa có hash (dữ liệu cũ)';
  return `${hash.slice(0, 12)}...${hash.slice(-10)}`;
}

function formatDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('vi-VN');
}

export default function WalletPage({ onBalanceChange }) {
  const [summary, setSummary] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [filterType, setFilterType] = useState('');
  const [activeAction, setActiveAction] = useState('deposit'); // deposit | withdraw | transfer
  const [viewMode, setViewMode] = useState('my'); // my | chain

  const [depositForm, setDepositForm] = useState({ amountUc: '100', note: '' });
  const [withdrawForm, setWithdrawForm] = useState({ amountUc: '', bankInfo: '' });
  const [transferForm, setTransferForm] = useState({
    recipientIdentifier: '',
    amountUc: '',
    note: '',
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadWallet = async (typeFilter = filterType) => {
    try {
      const [walletRes, ledgerRes] = await Promise.all([
        getWalletSummary(typeFilter),
        getCryptoLedger(),
      ]);
      setSummary(walletRes);
      setLedgerData(ledgerRes);
      if (onBalanceChange && walletRes?.user?.ucBalance !== undefined) {
        onBalanceChange(walletRes.user.ucBalance);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message || 'Không thể tải dữ liệu ví xu UC.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWallet(filterType);
  }, [filterType]);

  const handleDeposit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await depositUc({
        amountUc: Number(depositForm.amountUc),
        note: depositForm.note,
      });
      setSuccess(data.message);
      setDepositForm({ amountUc: '100', note: '' });
      await loadWallet(filterType);
    } catch (err) {
      setError(err?.response?.data?.message || 'Nạp xu UC thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await withdrawUc({
        amountUc: Number(withdrawForm.amountUc),
        bankInfo: withdrawForm.bankInfo,
      });
      setSuccess(data.message);
      setWithdrawForm({ amountUc: '', bankInfo: '' });
      await loadWallet(filterType);
    } catch (err) {
      setError(err?.response?.data?.message || 'Rút xu UC thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await transferUc({
        recipientIdentifier: transferForm.recipientIdentifier,
        amountUc: Number(transferForm.amountUc),
        note: transferForm.note,
      });
      setSuccess(data.message);
      setTransferForm({ recipientIdentifier: '', amountUc: '', note: '' });
      await loadWallet(filterType);
    } catch (err) {
      setError(err?.response?.data?.message || 'Chuyển xu UC thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang tải ví xu UC & Crypto Ledger...
      </div>
    );
  }

  const chainStatus = ledgerData?.chainStatus || summary?.chainStatus;
  const rows = viewMode === 'chain' ? ledgerData?.blocks || [] : summary?.transactions || [];

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-amber-500 to-orange-600 text-white rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">
            Số dư ví hiện tại
          </p>
          <p className="text-3xl font-bold mt-1">
            {summary?.user?.ucBalance?.toLocaleString('vi-VN') ?? 0} UC
          </p>
          <p className="text-xs text-amber-100 mt-1">
            1 UC = 10.000 VNĐ quy đổi học phí
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Tổng xu đã nhận / nạp</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            +{(summary?.stats?.totalIn ?? 0).toLocaleString('vi-VN')} UC
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {summary?.stats?.transactionCount ?? 0} giao dịch cá nhân
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Tổng xu đã chi / khóa</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">
            -{(summary?.stats?.totalOut ?? 0).toLocaleString('vi-VN')} UC
          </p>
          <p className="text-xs text-slate-400 mt-1">Bao gồm học phí & escrow</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Crypto Ledger (SHA-256)</p>
          <p
            className={`text-lg font-bold mt-1 ${
              chainStatus?.chainValid ? 'text-emerald-600' : 'text-red-600'
            }`}
          >
            {chainStatus?.chainValid ? '✓ Chuỗi hợp lệ' : '✕ Phát hiện sai lệch'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {chainStatus?.hashedBlocks ?? 0} / {chainStatus?.totalBlocks ?? 0} block có hash
          </p>
        </div>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'deposit', label: 'Nạp xu' },
              { id: 'withdraw', label: 'Rút xu' },
              { id: 'transfer', label: 'Chuyển xu' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveAction(tab.id);
                  setError('');
                  setSuccess('');
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  activeAction === tab.id
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeAction === 'deposit' && (
            <form onSubmit={handleDeposit} className="space-y-3" noValidate>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Số xu UC muốn nạp
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={depositForm.amountUc}
                  onChange={(e) =>
                    setDepositForm((p) => ({ ...p, amountUc: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nguồn nạp / Ghi chú
                </label>
                <input
                  type="text"
                  value={depositForm.note}
                  onChange={(e) =>
                    setDepositForm((p) => ({ ...p, note: e.target.value }))
                  }
                  placeholder="vd: Chuyển khoản Vietcombank"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận nạp xu UC'}
              </button>
            </form>
          )}

          {activeAction === 'withdraw' && (
            <form onSubmit={handleWithdraw} className="space-y-3" noValidate>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Số xu UC muốn rút
                </label>
                <input
                  type="number"
                  min={1}
                  value={withdrawForm.amountUc}
                  onChange={(e) =>
                    setWithdrawForm((p) => ({ ...p, amountUc: e.target.value }))
                  }
                  placeholder="vd: 50"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tài khoản ngân hàng / Ví nhận
                </label>
                <input
                  type="text"
                  value={withdrawForm.bankInfo}
                  onChange={(e) =>
                    setWithdrawForm((p) => ({ ...p, bankInfo: e.target.value }))
                  }
                  placeholder="vd: BIDV - 5801000xxx"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận rút xu UC'}
              </button>
            </form>
          )}

          {activeAction === 'transfer' && (
            <form onSubmit={handleTransfer} className="space-y-3" noValidate>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  MSSV hoặc Email người nhận
                </label>
                <input
                  type="text"
                  value={transferForm.recipientIdentifier}
                  onChange={(e) =>
                    setTransferForm((p) => ({
                      ...p,
                      recipientIdentifier: e.target.value,
                    }))
                  }
                  placeholder="vd: 4551050001"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Số xu UC chuyển
                </label>
                <input
                  type="number"
                  min={1}
                  value={transferForm.amountUc}
                  onChange={(e) =>
                    setTransferForm((p) => ({ ...p, amountUc: e.target.value }))
                  }
                  placeholder="vd: 30"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Lời nhắn
                </label>
                <input
                  type="text"
                  value={transferForm.note}
                  onChange={(e) =>
                    setTransferForm((p) => ({ ...p, note: e.target.value }))
                  }
                  placeholder="vd: Tiền photo tài liệu"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Đang chuyển...' : 'Chuyển xu UC'}
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('my')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  viewMode === 'my'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Biến động ví của tôi
              </button>
              <button
                type="button"
                onClick={() => setViewMode('chain')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  viewMode === 'chain'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Sổ cái Crypto Ledger (Toàn chuỗi)
              </button>
            </div>

            {viewMode === 'my' && (
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="">Tất cả loại giao dịch</option>
                {Object.entries(TYPE_LABELS).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              Chưa có giao dịch nào được ghi nhận.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {rows.map((tx) => {
                const typeMeta = TYPE_LABELS[tx.type] || {
                  label: tx.type,
                  badge: 'bg-slate-100 text-slate-700',
                };
                const isPositive = tx.amountUc > 0;
                return (
                  <div
                    key={tx.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          Block #{tx.id}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${typeMeta.badge}`}
                        >
                          {typeMeta.label}
                        </span>
                        {viewMode === 'chain' && tx.user && (
                          <span className="text-xs text-slate-600">
                            • {tx.user.fullName}
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-sm font-bold ${
                            isPositive ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isPositive ? `+${tx.amountUc}` : tx.amountUc} UC
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          Số dư sau: {tx.balanceAfter} UC •{' '}
                          {formatDateTime(tx.createdAt)}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700">{tx.description}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-200/80 font-mono text-[11px] text-slate-500">
                      <div title={tx.previousHash || ''}>
                        <span className="text-slate-400">Prev: </span>
                        {shortHash(tx.previousHash)}
                      </div>
                      <div title={tx.hash || ''}>
                        <span className="text-slate-400">Hash: </span>
                        <span className="text-blue-700 font-semibold">
                          {shortHash(tx.hash)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
