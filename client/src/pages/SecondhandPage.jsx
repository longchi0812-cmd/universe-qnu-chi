import { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../services/postService';
import {
  buySecondhandItem,
  createSecondhandItem,
  createTradeProposal,
  fetchSecondhandOverview,
  respondTradeProposal,
} from '../services/secondhandService';

const INITIAL_FORM = {
  type: 'SELL',
  title: '',
  category: 'Đồ điện tử',
  condition: 'Còn tốt',
  priceUc: '30',
  desiredItem: '',
  description: '',
};

const ITEM_STATUS_META = {
  AVAILABLE: { label: 'Đang mở', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  SOLD: { label: 'Đã bán', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  TRADED: { label: 'Đã trao đổi', className: 'bg-purple-50 text-purple-700 border-purple-200' },
};

export default function SecondhandPage({ user, onBalanceUpdated }) {
  const [ucBalance, setUcBalance] = useState(user?.ucBalance ?? 0);
  const [items, setItems] = useState([]);
  const [incomingProposals, setIncomingProposals] = useState([]);
  const [outgoingProposals, setOutgoingProposals] = useState([]);
  const [categories, setCategories] = useState([
    'Đồ điện tử',
    'Sách & Giáo trình',
    'Đồ gia dụng',
    'Phụ kiện',
    'Khác',
  ]);
  const [conditions, setConditions] = useState(['Mới 99%', 'Còn tốt', 'Đã qua sử dụng']);

  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [imageFile, setImageFile] = useState(null);

  const [tradeTargetId, setTradeTargetId] = useState(null);
  const [tradeForm, setTradeForm] = useState({
    offeredItemTitle: '',
    cashTopUpUc: '0',
    offeredNote: '',
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const syncData = (data) => {
    setItems(data.items || []);
    setIncomingProposals(data.incomingProposals || []);
    setOutgoingProposals(data.outgoingProposals || []);
    if (data.categories?.length) setCategories(data.categories);
    if (data.conditions?.length) setConditions(data.conditions);
    if (typeof data.ucBalance === 'number') {
      setUcBalance(data.ucBalance);
      if (onBalanceUpdated) onBalanceUpdated(data.ucBalance);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchSecondhandOverview({ type: typeFilter, search })
      .then((data) => {
        if (!active) return;
        syncData(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || 'Không thể tải danh sách chợ đồ cũ.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [typeFilter, search]);

  const handleCreateItem = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await createSecondhandItem({ ...form, imageFile });
      syncData(res);
      setForm(INITIAL_FORM);
      setImageFile(null);
      setShowForm(false);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể đăng vật phẩm.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuy = async (itemId) => {
    setBusyId(itemId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await buySecondhandItem(itemId);
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể mua vật phẩm.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendProposal = async (itemId) => {
    setBusyId(itemId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await createTradeProposal(itemId, {
        offeredItemTitle: tradeForm.offeredItemTitle,
        cashTopUpUc: Number(tradeForm.cashTopUpUc || 0),
        offeredNote: tradeForm.offeredNote,
      });
      syncData(res);
      setTradeTargetId(null);
      setTradeForm({ offeredItemTitle: '', cashTopUpUc: '0', offeredNote: '' });
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể gửi đề xuất trao đổi.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondProposal = async (proposalId, action) => {
    setBusyId(proposalId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await respondTradeProposal(proposalId, action);
      syncData(res);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể phản hồi đề xuất.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Chợ Đồ cũ &amp; Trao đổi vật phẩm
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Đăng bán (SELL) bằng ví UC hoặc trao đổi đồ cũ (BARTER) qua đề xuất TradeProposal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-right">
              <p className="text-[11px] font-medium text-amber-800">Số dư ví UC</p>
              <p className="text-sm font-bold text-amber-700">{ucBalance} UC</p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {showForm ? 'Đóng biểu mẫu' : '+ Đăng bán / Trao đổi đồ'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên vật phẩm, danh mục..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800"
          >
            <option value="ALL">Tất cả (SELL &amp; BARTER)</option>
            <option value="SELL">Đăng bán trực tiếp (SELL)</option>
            <option value="BARTER">Trao đổi vật phẩm (BARTER)</option>
          </select>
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

        {showForm && (
          <form
            onSubmit={handleCreateItem}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <select
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              <option value="SELL">SELL — Đăng bán bằng UC</option>
              <option value="BARTER">BARTER — Trao đổi vật phẩm</option>
            </select>
            <input
              type="text"
              placeholder="Tên vật phẩm (vd: Máy tính Casio fx-580VN X) *"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={form.condition}
              onChange={(e) => setForm((p) => ({ ...p, condition: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {conditions.map((cond) => (
                <option key={cond} value={cond}>
                  Tình trạng: {cond}
                </option>
              ))}
            </select>
            {form.type === 'SELL' ? (
              <input
                type="number"
                min={1}
                placeholder="Giá bán (UC) *"
                value={form.priceUc}
                onChange={(e) => setForm((p) => ({ ...p, priceUc: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            ) : (
              <input
                type="text"
                placeholder="Món đồ muốn đổi lấy *"
                value={form.desiredItem}
                onChange={(e) => setForm((p) => ({ ...p, desiredItem: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-semibold file:text-blue-700"
            />
            <textarea
              rows={2}
              placeholder="Mô tả chi tiết tình trạng vật phẩm..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Đang đăng...' : 'Đăng vật phẩm'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Incoming & Outgoing Trade Proposals */}
      {(incomingProposals.length > 0 || outgoingProposals.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {incomingProposals.length > 0 && (
            <div className="bg-white rounded-2xl border border-purple-200 shadow-sm p-5 space-y-3">
              <h2 className="text-sm font-bold text-purple-900">
                Đề xuất trao đổi nhận được ({incomingProposals.length})
              </h2>
              <div className="space-y-2.5">
                {incomingProposals.map((prop) => (
                  <div
                    key={prop.id}
                    className="rounded-xl border border-slate-200 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900">
                        {prop.proposer?.fullName} muốn đổi lấy "{prop.item?.title}"
                      </span>
                      <span className="font-semibold text-purple-700">{prop.status}</span>
                    </div>
                    <p className="text-xs text-slate-700">
                      Đề xuất: <strong>{prop.offeredItemTitle}</strong>
                      {prop.cashTopUpUc > 0 ? ` + bù ${prop.cashTopUpUc} UC` : ''}
                    </p>
                    {prop.offeredNote && (
                      <p className="text-xs text-slate-500">Ghi chú: {prop.offeredNote}</p>
                    )}
                    {prop.status === 'PENDING' && (
                      <div className="pt-1 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleRespondProposal(prop.id, 'ACCEPT')}
                          disabled={busyId === prop.id}
                          className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Chấp nhận đổi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondProposal(prop.id, 'REJECT')}
                          disabled={busyId === prop.id}
                          className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Từ chối
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {outgoingProposals.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Đề xuất trao đổi bạn đã gửi ({outgoingProposals.length})
              </h2>
              <div className="space-y-2.5">
                {outgoingProposals.map((prop) => (
                  <div
                    key={prop.id}
                    className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        Đổi "{prop.offeredItemTitle}" → "{prop.item?.title}"
                      </p>
                      {prop.cashTopUpUc > 0 && (
                        <p className="text-amber-700">Bù thêm: {prop.cashTopUpUc} UC</p>
                      )}
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                      {prop.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Items Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải danh sách đồ cũ...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Chưa có vật phẩm nào trên chợ đồ cũ. Hãy đăng món đồ đầu tiên!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const isMine = item.sellerId === user?.id;
            const isAvailable = item.status === 'AVAILABLE';
            const statusInfo = ITEM_STATUS_META[item.status] || ITEM_STATUS_META.AVAILABLE;

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {item.imageUrl && (
                    <img
                      src={resolveMediaUrl(item.imageUrl)}
                      alt={item.title}
                      className="w-full h-44 object-cover border-b border-slate-100"
                    />
                  )}
                  <div className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          item.type === 'SELL'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-purple-50 text-purple-700 border-purple-200'
                        }`}
                      >
                        {item.type === 'SELL' ? 'BÁN (SELL)' : 'TRAO ĐỔI (BARTER)'}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.className}`}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
                    <p className="text-xs text-slate-500">
                      {item.category} • {item.condition}
                    </p>
                    {item.description && (
                      <p className="text-xs text-slate-600">{item.description}</p>
                    )}

                    {item.type === 'SELL' ? (
                      <p className="text-sm font-bold text-amber-600">{item.priceUc} UC</p>
                    ) : (
                      <p className="text-xs font-semibold text-purple-700">
                        Muốn đổi: {item.desiredItem}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      Người đăng: <strong>{item.seller?.fullName}</strong>
                    </span>
                    {isAvailable && !isMine && (
                      <div className="flex items-center gap-1.5">
                        {item.type === 'SELL' && (
                          <button
                            type="button"
                            onClick={() => handleBuy(item.id)}
                            disabled={busyId === item.id}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                          >
                            {busyId === item.id ? 'Đang mua...' : `Mua (${item.priceUc} UC)`}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setTradeTargetId((prev) => (prev === item.id ? null : item.id))
                          }
                          className="rounded-lg border border-purple-300 bg-purple-50 px-2.5 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                        >
                          Đề xuất đổi
                        </button>
                      </div>
                    )}
                  </div>

                  {tradeTargetId === item.id && (
                    <div className="rounded-xl border border-purple-200 bg-purple-50 p-2.5 space-y-2">
                      <input
                        type="text"
                        placeholder="Món đồ bạn muốn đổi *"
                        value={tradeForm.offeredItemTitle}
                        onChange={(e) =>
                          setTradeForm((p) => ({ ...p, offeredItemTitle: e.target.value }))
                        }
                        className="w-full rounded-lg border border-purple-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={0}
                          placeholder="Bù UC"
                          value={tradeForm.cashTopUpUc}
                          onChange={(e) =>
                            setTradeForm((p) => ({ ...p, cashTopUpUc: e.target.value }))
                          }
                          className="w-24 rounded-lg border border-purple-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Ghi chú"
                          value={tradeForm.offeredNote}
                          onChange={(e) =>
                            setTradeForm((p) => ({ ...p, offeredNote: e.target.value }))
                          }
                          className="flex-1 rounded-lg border border-purple-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSendProposal(item.id)}
                        disabled={busyId === item.id}
                        className="w-full rounded-lg bg-purple-600 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
                      >
                        Gửi đề xuất trao đổi
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
