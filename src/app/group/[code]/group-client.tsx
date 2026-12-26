'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  addGroupItemAction,
  hostMergeToCartAction,
  updateGroupItemQtyAction,
  removeGroupItemAction,
  clearGroupItemsAction,
} from './actions';

type Props = {
  code: string;
  initialSession: any;
  initialItems: any[];
  initialMenu: any[];
  initialHost: { name: string; diet: string; allergens: string[] } | null;
  initialError: string;
};

export default function GroupClient({
  code,
  initialSession,
  initialItems,
  initialMenu,
  initialHost,
  initialError,
}: Props) {
  const router = useRouter();

  const [session] = useState<any>(initialSession);
  const [items, setItems] = useState<any[]>(initialItems || []);
  const [menu] = useState<any[]>(initialMenu || []);
  const [friendName, setFriendName] = useState('');
  const [error, setError] = useState(initialError || '');
  const [busy, setBusy] = useState(false);
  const [mergeMsg, setMergeMsg] = useState('');
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    setItems(initialItems || []);
  }, [initialItems]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('twiggy_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.token) setToken(parsed.token);
      }
    } catch {
      // ignore
    }
  }, []);

  async function addDish(dish: any) {
    if (!friendName.trim()) {
      setError('Please enter your name first');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await addGroupItemAction(code, friendName.trim(), dish.id, 1);
      if (res?.error) {
        setError(res.error);
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function changeQty(itemId: string, newQty: number) {
    setError('');
    setBusy(true);
    try {
      const res = await updateGroupItemQtyAction(code, itemId, newQty);
      if (res?.error) {
        setError(res.error);
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(itemId: string) {
    setError('');
    setBusy(true);
    try {
      const res = await removeGroupItemAction(code, itemId);
      if (res?.error) {
        setError(res.error);
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function clearAll() {
    setError('');
    setBusy(true);
    try {
      const res = await clearGroupItemsAction(code);
      if (res?.error) {
        setError(res.error);
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function hostMergeToCart() {
    if (!token) {
      setError('Please log in on the home page as the group host first.');
      return;
    }
    setBusy(true);
    setError('');
    setMergeMsg('');
    try {
      const res = await hostMergeToCartAction(code, token);
      if (res?.error) {
        if (res.blocked?.length) {
          setError(
            `${res.message} Blocked: ` +
              res.blocked.map((b: any) => `${b.name} (${b.friend}, ${b.reason})`).join('; ')
          );
        } else {
          setError(res.error);
        }
        return;
      }
      if (res.blocked?.length) {
        setMergeMsg(
          `${res.message} Blocked: ` +
            res.blocked.map((b: any) => `${b.name} (${b.friend}, ${b.reason})`).join('; ')
        );
        if ((res.added || 0) > 0) {
          setTimeout(() => router.push('/'), 2500);
        }
        return;
      }
      setMergeMsg(res.message || 'Merged group items into your cart!');
      setTimeout(() => router.push('/'), 1500);
    } finally {
      setBusy(false);
    }
  }

  const total = items.reduce((s, it) => s + (it.price || 0) * (it.qty || 1), 0);

  return (
    <main className="min-h-screen bg-[#FFF8F0] text-slate-900 p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-[#E46E0D] uppercase tracking-wide">
              Twiggy Genie · Group Order
            </div>
            <h1 className="text-2xl md:text-3xl font-black mt-1">
              {session?.restaurant_name || 'Group Order'}
            </h1>
            {session && (
              <div className="text-xs text-slate-500 mt-1">
                Share code: <span className="font-mono font-bold text-slate-800">{session.code}</span> ·{' '}
                {session.is_open ? (
                  <span className="text-[#1BA672] font-bold">Open now</span>
                ) : (
                  <span className="text-red-600 font-bold">Closed</span>
                )}
              </div>
            )}
            {initialHost && (
              <div className="text-[11px] text-slate-500 mt-1">
                Host: <span className="font-bold text-slate-700">{initialHost.name}</span> ·{' '}
                <span className="text-[#1BA672] font-semibold">{initialHost.diet}</span>
                {initialHost.allergens?.length ? (
                  <>
                    {' '}· avoiding{' '}
                    <span className="text-red-600 font-semibold">
                      {initialHost.allergens.join(', ')}
                    </span>
                  </>
                ) : null}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold hover:bg-slate-50"
          >
            Back to Genie
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs px-4 py-3 leading-relaxed">
            {error}
          </div>
        )}

        {mergeMsg && (
          <div className="rounded-xl bg-[#60B246]/15 border border-[#60B246]/40 text-[#1BA672] text-xs font-bold px-4 py-3 leading-relaxed">
            ✅ {mergeMsg}
          </div>
        )}

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-2">
          <label className="text-xs font-bold text-slate-700">
            Your Name (friends add items under this)
          </label>
          <input
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
            placeholder="e.g. Riya / Arjun"
            value={friendName}
            onChange={e => setFriendName(e.target.value)}
          />
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {/* Menu */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
            <div className="font-extrabold text-sm mb-3">
              Menu ({menu.length} dishes)
            </div>
            {menu.length === 0 ? (
              <div className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl p-4 text-center">
                No dishes found for this restaurant.
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {menu.map(d => (
                  <div
                    key={d.id}
                    className={`rounded-xl border p-3 text-xs ${
                      d.unsafe_for_host
                        ? 'border-red-200 bg-red-50/40'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">{d.name}</div>
                        <div className="text-slate-500 mt-0.5">
                          ₹{d.price} · {d.veg_type} · {d.jain_friendly ? 'Jain-friendly' : 'Not Jain'}
                        </div>
                        {d.allergens && (
                          <div className="text-red-500 text-[11px] mt-0.5">
                            Allergens: {d.allergens}
                          </div>
                        )}
                        {d.unsafe_for_host && (
                          <div className="text-[11px] font-bold text-red-600 mt-1">
                            🚫 Host guardrail: {d.host_block_reason}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busy || !session?.is_open}
                        onClick={() => addDish(d)}
                        className="shrink-0 rounded-lg bg-[#FC8019] hover:bg-[#e56e10] text-white font-bold px-3 py-1.5 text-xs disabled:opacity-50"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Group Cart */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="font-extrabold text-sm">
                Group Cart ({items.reduce((s, it) => s + (it.qty || 1), 0)} items)
              </div>
              {items.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={clearAll}
                  className="text-[11px] font-bold px-2 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition disabled:opacity-50"
                >
                  Clear
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl p-4 text-center">
                No items added yet. Enter your name and add dishes from the menu.
              </div>
            ) : (
              <div className="space-y-2 flex-1 overflow-y-auto max-h-72">
                {items.map(it => (
                  <div
                    key={it.id}
                    className={`rounded-xl border p-3 text-xs ${
                      it.unsafe_for_host
                        ? 'border-red-200 bg-red-50/40'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">{it.dishName}</div>
                        <div className="text-slate-500">
                          Added by{' '}
                          <span className="font-semibold text-[#E46E0D]">{it.friendName}</span>
                        </div>
                        {it.unsafe_for_host && (
                          <div className="text-[11px] font-bold text-red-600 mt-0.5">
                            🚫 Host guardrail: {it.host_block_reason}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => removeItem(it.id)}
                        className="text-[11px] font-bold text-red-600 hover:bg-red-50 px-2 py-0.5 rounded-lg border border-red-200 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => changeQty(it.id, (it.qty || 1) - 1)}
                          className="px-2.5 py-1 text-sm font-black text-[#FC8019] hover:bg-[#FC8019]/10 disabled:opacity-50"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={it.qty}
                          disabled={busy}
                          onChange={e => {
                            const v = parseInt(e.target.value, 10);
                            if (!Number.isNaN(v)) changeQty(it.id, v);
                          }}
                          className="w-10 text-center text-xs font-bold bg-transparent focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => changeQty(it.id, (it.qty || 1) + 1)}
                          className="px-2.5 py-1 text-sm font-black text-[#60B246] hover:bg-[#60B246]/10 disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>

                      <div className="font-extrabold text-slate-800">
                        × ₹{it.price} ={' '}
                        <span className="text-[#E46E0D]">₹{(it.price || 0) * (it.qty || 1)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 mt-3 border-t border-dashed border-slate-200 flex items-center justify-between font-extrabold">
              <span>Group Total</span>
              <span className="text-[#1BA672]">₹{total}</span>
            </div>

            <button
              type="button"
              disabled={busy || items.length === 0}
              onClick={hostMergeToCart}
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-[#FC8019] to-[#FF5200] text-white font-bold py-2.5 text-sm disabled:opacity-50 shadow-md"
            >
              {busy ? 'Merging…' : 'Host: Merge to My Cart & Checkout'}
            </button>
            <div className="text-[11px] text-slate-400 mt-2 text-center">
              Safe items replace old cart. Host diet/allergen guardrails block unsafe items.
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}