'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

export default function GroupPage() {
  const params = useParams();
  const code = String(params?.code || '').toUpperCase();

  const [session, setSession] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [menu, setMenu] = useState<any[]>([]);
  const [friendName, setFriendName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mergeMsg, setMergeMsg] = useState('');

  async function load() {
    const res = await fetch(`/api/group/${code}`);
    const j = await res.json();
    if (!res.ok) {
      setError(j.error || 'Group not found');
      return;
    }
    setSession(j.session);
    setItems(j.items || []);
    setMenu(j.menu || []);
  }

  useEffect(() => {
    if (code) load();
  }, [code]);

  async function addDish(dish: any) {
    if (!friendName.trim()) {
      setError('Enter your name first');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await fetch(`/api/group/${code}/add`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ friendName, dishId: dish.id, qty: 1 }),
      });
      const j = await res.json();
      if (!res.ok) {
        setError(j.error || 'Failed to add');
        return;
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function mergeIntoHostCart() {
    const saved = localStorage.getItem('twiggy_session');
    let token = '';
    try {
      token = saved ? JSON.parse(saved).token : '';
    } catch {
      token = '';
    }
    if (!token) {
      setMergeMsg('Log in as the host user on the main app first, then click this again.');
      return;
    }
    const res = await fetch(`/api/group/${code}/checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    const j = await res.json();
    setMergeMsg(j.message || j.error || JSON.stringify(j));
  }

  const total = items.reduce((s, it) => s + it.price * it.qty, 0);

  return (
    <main className="min-h-screen bg-[#FFF8F0] text-slate-900 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="rounded-3xl bg-white border border-slate-200 shadow-lg p-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FC8019]/10 border border-[#FC8019]/25 px-3 py-1 text-xs font-bold text-[#E46E0D]">
            👥 TWIGGY GROUP ORDER · CODE {code}
          </div>

          {!session && !error && <div className="mt-4 text-sm text-slate-500">Loading group order…</div>}
          {error && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm p-3">
              {error}
            </div>
          )}

          {session && (
            <>
              <h1 className="mt-3 text-2xl font-black text-slate-900">{session.restaurant_name}</h1>
              <p className="text-xs text-slate-500 mt-1">
                {session.is_open ? 'Restaurant is OPEN · Friends can add dishes below' : 'Restaurant is currently CLOSED'}
              </p>

              <div className="mt-4 flex flex-col sm:flex-row gap-2">
                <input
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Your name (e.g. Priya)"
                  value={friendName}
                  onChange={e => setFriendName(e.target.value)}
                />
                <button
                  type="button"
                  onClick={mergeIntoHostCart}
                  className="rounded-xl bg-[#60B246] hover:bg-[#1BA672] text-white font-bold px-4 py-2.5 text-xs"
                >
                  Host: Merge into My Cart
                </button>
              </div>

              {mergeMsg && (
                <div className="mt-2 rounded-xl bg-[#60B246]/10 border border-[#60B246]/30 text-[#1BA672] text-xs p-3 font-semibold">
                  {mergeMsg}
                </div>
              )}

              <h2 className="mt-6 font-extrabold text-sm text-slate-800">Menu — tap to add your item</h2>
              <div className="mt-2 grid sm:grid-cols-2 gap-2.5">
                {menu.map(d => (
                  <button
                    key={d.id}
                    type="button"
                    disabled={busy || !session.is_open}
                    onClick={() => addDish(d)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 hover:border-[#FC8019] p-3 text-left transition disabled:opacity-50"
                  >
                    <div className="font-bold text-sm text-slate-900">{d.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      ₹{d.price} · {d.veg_type} · {d.allergens ? `allergens: ${d.allergens}` : 'no allergens'}
                    </div>
                  </button>
                ))}
              </div>

              <div className="mt-6 border-t border-slate-200 pt-4">
                <h2 className="font-extrabold text-sm text-slate-800">
                  Friends' Basket ({items.length} items · ₹{total})
                </h2>
                {items.length === 0 ? (
                  <div className="text-xs text-slate-500 mt-2">No items yet. Enter your name and tap a dish above.</div>
                ) : (
                  <div className="mt-2 space-y-2">
                    {items.map(it => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-900">{it.dishName}</span> × {it.qty}{' '}
                          <span className="text-slate-400">by {it.friendName}</span>
                        </div>
                        <div className="font-extrabold text-[#E46E0D]">₹{it.price * it.qty}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}