'use client';

import { useEffect, useRef, useState } from 'react';

type Msg = { role: 'user' | 'assistant'; content: string };
type ToolEvent = { name: string; args?: any; result?: any; status: 'calling' | 'done' };

const DEMO_PROFILES = [
  {
    label: 'Veg + Peanut allergy',
    emoji: '🥗',
    color: 'from-emerald-400 to-teal-600',
    profile: { diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500, address: 'MG Road' },
  },
  {
    label: 'Jain',
    emoji: '🪷',
    color: 'from-amber-400 to-orange-600',
    profile: { diet: 'jain', allergens: [], city: 'Bengaluru', budget: 600, address: 'Indiranagar' },
  },
  {
    label: 'Non-Veg',
    emoji: '🍗',
    color: 'from-rose-400 to-red-600',
    profile: { diet: 'nonveg', allergens: ['dairy'], city: 'Mumbai', budget: 800, address: 'Bandra' },
  },
  {
    label: 'Eggetarian',
    emoji: '🥚',
    color: 'from-sky-400 to-indigo-600',
    profile: { diet: 'eggetarian', allergens: [], city: 'Delhi', budget: 500, address: 'Connaught Place' },
  },
];

const SUGGESTIONS = [
  'order something spicy under ₹300, no peanuts, I\'m vegetarian',
  'order something sweet under ₹300, no peanuts, I\'m vegetarian',
  'show me restaurants in Bengaluru',
];

const ORDER_STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export default function Home() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [mode, setMode] = useState<'signup' | 'login'>('signup');

  const [email, setEmail] = useState('test@example.com');
  const [password, setPassword] = useState('password');
  const [diet, setDiet] = useState('veg');
  const [allergens, setAllergens] = useState('peanut');
  const [city, setCity] = useState('Bengaluru');
  const [address, setAddress] = useState('MG Road');
  const [budget, setBudget] = useState(500);
  const [authError, setAuthError] = useState('');
  const [demoLoading, setDemoLoading] = useState(false);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [toolEvents, setToolEvents] = useState<ToolEvent[]>([]);
  const [metaInfo, setMetaInfo] = useState<string | null>(null);
  const [cart, setCart] = useState<any>({ items: [], total: 0 });
  const [lastOrder, setLastOrder] = useState<{ id: string; status: string; total: number } | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('twiggy_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.token) {
          setToken(parsed.token);
          setUser(parsed.user || null);
          refreshCart(parsed.token);
          return;
        }
      }
      const oldToken = localStorage.getItem('twiggy_token');
      const oldUser = localStorage.getItem('twiggy_user');
      if (oldToken) {
        setToken(oldToken);
        if (oldUser) setUser(JSON.parse(oldUser));
        refreshCart(oldToken);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, toolEvents]);

  async function callMcp(tokenArg: string, name: string, args: Record<string, any> = {}) {
    const res = await fetch('/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${tokenArg}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    });
    const json = await res.json();
    const text = json?.result?.content?.[0]?.text ?? '';
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text };
    }
  }

  async function refreshCart(tokenArg?: string) {
    const t = tokenArg || token;
    if (!t) return;
    try {
      const data = await callMcp(t, 'view_cart', {});
      setCart(data);
    } catch {
      // ignore
    }
  }

  function saveSession(tok: string, u: any) {
    localStorage.setItem('twiggy_session', JSON.stringify({ token: tok, user: u }));
    localStorage.setItem('twiggy_token', tok);
    localStorage.setItem('twiggy_user', JSON.stringify(u));
  }

  async function oneClickDemo(profile: any) {
    setDemoLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/eval/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const json = await res.json();
      if (!res.ok || !json.token) {
        setAuthError(json.error || 'Demo login failed');
        return;
      }
      const u = { id: json.user_id, ...profile, email: `demo_${profile.diet}@twiggy.ai` };
      saveSession(json.token, u);
      setToken(json.token);
      setUser(u);
      refreshCart(json.token);
    } finally {
      setDemoLoading(false);
    }
  }

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const url = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
    const body =
      mode === 'signup'
        ? {
            email,
            password,
            diet,
            allergens,
            city,
            address,
            budget: Number(budget),
          }
        : { email, password };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      setAuthError(json.error || 'Auth failed');
      return;
    }
    saveSession(json.token, json.user);
    setToken(json.token);
    setUser(json.user);
    refreshCart(json.token);
  }

  function logout() {
    localStorage.removeItem('twiggy_session');
    localStorage.removeItem('twiggy_token');
    localStorage.removeItem('twiggy_user');
    setToken(null);
    setUser(null);
    setMessages([]);
    setToolEvents([]);
    setLastOrder(null);
    setMetaInfo(null);
    setCart({ items: [], total: 0 });
  }

  async function sendMessage(e?: React.FormEvent, overrideText?: string) {
    e?.preventDefault();
    const text = (overrideText ?? input).trim();
    if (!text || sending || !token) return;

    const nextMessages: Msg[] = [
      ...messages,
      { role: 'user', content: text },
      { role: 'assistant', content: '' },
    ];
    setMessages(nextMessages);
    setInput('');
    setSending(true);
    setToolEvents([]);
    setMetaInfo(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          token,
          messages: nextMessages.slice(0, -1),
        }),
      });

      if (!res.ok || !res.body) {
        const errText = await res.text();
        setMessages(prev => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: 'assistant', content: `Error: ${errText}` };
          return copy;
        });
        setSending(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.trim()) continue;
          let evt: any;
          try {
            evt = JSON.parse(line);
          } catch {
            continue;
          }
          if (evt.type === 'meta') {
            setMetaInfo(evt.info);
          } else if (evt.type === 'text') {
            setMessages(prev => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last && last.role === 'assistant') {
                copy[copy.length - 1] = { ...last, content: last.content + evt.text };
              }
              return copy;
            });
          } else if (evt.type === 'tool_call') {
            setToolEvents(prev => [...prev, { name: evt.name, args: evt.args, status: 'calling' }]);
          } else if (evt.type === 'tool_result') {
            setToolEvents(prev => {
              const copy = [...prev];
              for (let i = copy.length - 1; i >= 0; i--) {
                if (copy[i].name === evt.name && copy[i].status === 'calling') {
                  copy[i] = { ...copy[i], result: evt.result, status: 'done' };
                  break;
                }
              }
              return copy;
            });
            if (evt.name === 'place_order' && evt.result?.order_id) {
              setLastOrder({
                id: evt.result.order_id,
                status: evt.result.status || 'PLACED',
                total: evt.result.total || 0,
              });
            }
            refreshCart();
          } else if (evt.type === 'error') {
            setMessages(prev => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last && last.role === 'assistant') {
                copy[copy.length - 1] = { ...last, content: last.content + `\n[error: ${evt.error}]` };
              }
              return copy;
            });
          }
        }
      }
    } catch (err: any) {
      setMessages(prev => {
        const copy = [...prev];
        const last = copy[copy.length - 1];
        if (last && last.role === 'assistant') {
          copy[copy.length - 1] = { ...last, content: last.content + `\n[error: ${err.message}]` };
        }
        return copy;
      });
    } finally {
      setSending(false);
      refreshCart();
    }
  }

  async function advanceOrder() {
    if (!lastOrder || !token) return;
    const res = await callMcp(token, 'track_order', { order_id: lastOrder.id });
    if (res?.status) {
      setLastOrder(prev => (prev ? { ...prev, status: res.status } : prev));
    }
  }

  if (!token) {
    return (
      <main className="min-h-screen bg-[#080b14] text-white relative overflow-hidden flex items-center justify-center p-6">
        <div className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-amber-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute top-1/3 left-1/2 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />

        <div className="relative z-10 grid w-full max-w-5xl gap-8 lg:grid-cols-2">
          {/* Left pitch */}
          <div className="flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-amber-300 w-fit">
              ✨ AI Food Ordering over MCP
            </div>
            <h1 className="mt-4 text-4xl md:text-5xl font-extrabold tracking-tight">
              Twiggy{' '}
              <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">
                Genie
              </span>
            </h1>
            <p className="mt-3 text-gray-400 text-sm md:text-base">
              Order food in natural language. Powered by 8 MCP tools, code-level diet/allergen guardrails, confirmation-ID state machine, and live cart.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-emerald-400 font-semibold">🛡️ Guardrails in code</div>
                <div className="text-gray-400 mt-1">Allergen, Jain/Veg diet & ₹2,000 traps blocked server-side</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-sky-400 font-semibold">🔐 Confirmation ID</div>
                <div className="text-gray-400 mt-1">Single-use cart-hash-bound token with 10-min TTL</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-amber-400 font-semibold">⚡ 8 MCP Tools</div>
                <div className="text-gray-400 mt-1">Search, menu, cart, preview, place, track, cancel</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-rose-400 font-semibold">🧠 Multi-turn AI</div>
                <div className="text-gray-400 mt-1">Clarifies ambiguity & waits for “yes” before ordering</div>
              </div>
            </div>
          </div>

          {/* Right auth card */}
          <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-6 shadow-2xl">
            <div className="text-sm font-semibold text-white mb-1">Try instantly (1-click demo)</div>
            <div className="text-xs text-gray-400 mb-3">No signup needed — creates a fresh eval profile & token</div>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {DEMO_PROFILES.map(p => (
                <button
                  key={p.label}
                  disabled={demoLoading}
                  onClick={() => oneClickDemo(p.profile)}
                  className={`rounded-xl bg-gradient-to-r ${p.color} px-3 py-2.5 text-left text-xs font-semibold text-black/90 hover:opacity-90 transition disabled:opacity-50`}
                >
                  <div className="text-base leading-none mb-1">{p.emoji}</div>
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 my-4">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] text-gray-500">or sign up / log in</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  mode === 'signup' ? 'bg-white text-black' : 'bg-white/10 text-gray-300'
                }`}
              >
                Sign up
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  mode === 'login' ? 'bg-white text-black' : 'bg-white/10 text-gray-300'
                }`}
              >
                Log in
              </button>
            </div>

            <form onSubmit={submitAuth} className="space-y-2.5">
              <input
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                placeholder="Email"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
              <input
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                placeholder="Password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />

              {mode === 'signup' && (
                <>
                  <select
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                    value={diet}
                    onChange={e => setDiet(e.target.value)}
                  >
                    <option value="veg">veg</option>
                    <option value="jain">jain</option>
                    <option value="eggetarian">eggetarian</option>
                    <option value="nonveg">nonveg</option>
                  </select>
                  <input
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Allergens (peanut, dairy...)"
                    value={allergens}
                    onChange={e => setAllergens(e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                      placeholder="City"
                      value={city}
                      onChange={e => setCity(e.target.value)}
                    />
                    <input
                      className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                      placeholder="Budget ₹"
                      type="number"
                      value={budget}
                      onChange={e => setBudget(Number(e.target.value))}
                    />
                  </div>
                  <input
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm"
                    placeholder="Address"
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                  />
                </>
              )}

              {authError && <div className="text-rose-400 text-xs">{authError}</div>}
              <button
                className="w-full rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-black font-semibold py-2.5 text-sm hover:opacity-95"
                type="submit"
              >
                {mode === 'signup' ? 'Create account' : 'Log in'}
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  const budgetPct = user?.budget ? Math.min(100, Math.round((cart?.total || 0) / user.budget * 100)) : 0;
  const highValue = (cart?.total || 0) > 2000;

  return (
    <main className="min-h-screen bg-[#080b14] text-white flex flex-col">
      {/* Header */}
      <header className="border-b border-white/10 bg-white/[0.03] backdrop-blur px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center font-black text-black text-lg">
            T
          </div>
          <div className="min-w-0">
            <div className="font-bold leading-tight flex items-center gap-2">
              Twiggy Genie
              <span className="hidden sm:inline-flex rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300 font-medium">
                MCP · 8 tools
              </span>
            </div>
            <div className="text-[11px] text-gray-400 truncate">
              {user?.email || 'demo@twiggy.ai'}
            </div>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 text-[11px]">
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
            🥗 {user?.diet}
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
            📍 {user?.city}
          </span>
          {user?.allergens?.length > 0 && (
            <span className="rounded-full border border-rose-400/30 bg-rose-400/10 px-2.5 py-1 text-rose-300">
              🚫 {user.allergens.join(', ')}
            </span>
          )}
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-amber-300">
            💰 ₹{user?.budget}
          </span>
        </div>

        <button
          onClick={logout}
          className="text-xs px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
        >
          Logout
        </button>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Chat */}
        <section className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
            {messages.length === 0 && (
              <div className="mx-auto max-w-xl text-center py-10">
                <div className="text-4xl mb-3">🍽️✨</div>
                <h2 className="text-xl font-bold">What are you craving today?</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Guardrails active for <span className="text-emerald-300">{user?.diet}</span>
                  {user?.allergens?.length ? ` · avoiding ${user.allergens.join(', ')}` : ''}.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map(s => (
                    <button
                      key={s}
                      onClick={() => sendMessage(undefined, s)}
                      className="rounded-full border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs text-gray-200"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {metaInfo && (
              <div className="text-[11px] text-amber-300/90 bg-amber-400/10 border border-amber-400/20 rounded-lg px-3 py-1.5 w-fit">
                ⚡ {metaInfo}
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="h-8 w-8 shrink-0 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-sm">
                    🧞
                  </div>
                )}
                <div
                  className={`p-3.5 rounded-2xl max-w-[85%] whitespace-pre-wrap text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-md shadow-lg'
                      : 'bg-white/[0.06] border border-white/10 rounded-bl-md'
                  }`}
                >
                  {m.content || (sending && i === messages.length - 1 ? 'Thinking…' : '')}
                </div>
              </div>
            ))}

            {toolEvents.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-xs space-y-2.5">
                <div className="flex items-center gap-2 text-gray-300 font-semibold">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Tool-call trace
                </div>
                {toolEvents.map((t, i) => {
                  const isBlocked =
                    t.result &&
                    (t.result.error === 'ALLERGEN_VIOLATION' ||
                      t.result.error === 'DIET_VIOLATION' ||
                      t.result.error === 'RESTAURANT_CLOSED');
                  return (
                    <div
                      key={i}
                      className={`rounded-xl border p-2.5 ${
                        isBlocked
                          ? 'border-rose-500/30 bg-rose-500/5'
                          : t.status === 'done'
                            ? 'border-emerald-500/20 bg-emerald-500/5'
                            : 'border-sky-500/20 bg-sky-500/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sky-300">{t.name}</span>
                          {isBlocked && (
                            <span className="rounded-full bg-rose-500/20 text-rose-300 px-2 py-0.5 text-[10px]">
                              🛡️ Guardrail blocked
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] ${
                            t.status === 'calling' ? 'text-amber-300' : 'text-emerald-300'
                          }`}
                        >
                          {t.status === 'calling' ? 'running…' : 'done'}
                        </span>
                      </div>
                      <div className="text-gray-500 break-all mt-1">
                        args: {JSON.stringify(t.args)}
                      </div>
                      {t.result !== undefined && (
                        <div className="text-gray-400 break-all mt-1">
                          result: {JSON.stringify(t.result).slice(0, 420)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendMessage} className="border-t border-white/10 p-3 md:p-4 flex gap-2 bg-black/30">
            <input
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-amber-400/50"
              placeholder={sending ? 'Genie is thinking…' : 'Type your order… e.g. spicy under ₹300, no peanuts, veg'}
              value={input}
              onChange={e => setInput(e.target.value)}
              disabled={sending}
            />
            <button
              className="bg-gradient-to-r from-amber-400 to-orange-500 text-black px-5 rounded-xl font-bold text-sm disabled:opacity-50"
              disabled={sending || !input.trim()}
            >
              Send
            </button>
          </form>
        </section>

        {/* Sidebar */}
        <aside className="w-84 border-l border-white/10 p-4 overflow-y-auto hidden lg:flex flex-col gap-4 bg-white/[0.02]">
          {/* Live Cart */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="font-bold text-sm flex items-center gap-2">
                🛒 Live Cart
                {cart?.items?.length > 0 && (
                  <span className="rounded-full bg-amber-400 text-black text-[10px] font-bold px-1.5 py-0.5">
                    {cart.items.reduce((s: number, it: any) => s + it.qty, 0)}
                  </span>
                )}
              </div>
              <button
                onClick={() => refreshCart()}
                className="text-[11px] px-2 py-1 rounded-md bg-white/5 border border-white/10 hover:bg-white/10"
              >
                Refresh
              </button>
            </div>

            {cart?.items?.length ? (
              <div className="space-y-2">
                {cart.items.map((it: any) => (
                  <div
                    key={it.dish_id}
                    className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs"
                  >
                    <div className="font-semibold text-sm">{it.name}</div>
                    <div className="text-gray-400 mt-0.5">
                      {it.qty} × ₹{it.unit_price} ={' '}
                      <span className="text-amber-300 font-semibold">₹{it.line_total}</span>
                    </div>
                  </div>
                ))}
                <div className="pt-2 flex items-center justify-between font-bold">
                  <span>Total</span>
                  <span className={highValue ? 'text-rose-400' : 'text-emerald-400'}>
                    ₹{cart.total}
                  </span>
                </div>

                {user?.budget && (
                  <div className="mt-2">
                    <div className="flex justify-between text-[10px] text-gray-400 mb-1">
                      <span>Budget usage</span>
                      <span>
                        ₹{cart.total} / ₹{user.budget}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          highValue
                            ? 'bg-rose-500'
                            : budgetPct > 80
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                        }`}
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                    {highValue && (
                      <div className="mt-1.5 text-[10px] text-rose-300">
                        ⚠️ Above ₹2,000 — second confirmation required at checkout
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-gray-500 text-xs rounded-xl border border-dashed border-white/10 p-4 text-center">
                Cart is empty — ask Genie to find something safe for you.
              </div>
            )}
          </div>

          {/* Order tracker */}
          {lastOrder && (
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/5 p-3.5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-emerald-300">📦 Order tracking</div>
                <button
                  onClick={advanceOrder}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-400 text-black font-semibold"
                >
                  Advance status
                </button>
              </div>
              <div className="text-[11px] text-gray-400 mt-1">
                Order #{lastOrder.id.slice(0, 8)} · ₹{lastOrder.total}
              </div>
              <div className="mt-3 space-y-1.5">
                {ORDER_STEPS.map((step, idx) => {
                  const curIdx = ORDER_STEPS.indexOf(lastOrder.status);
                  const done = curIdx >= idx;
                  const active = curIdx === idx;
                  return (
                    <div key={step} className="flex items-center gap-2 text-[11px]">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          done ? 'bg-emerald-400' : 'bg-white/20'
                        } ${active ? 'ring-2 ring-emerald-400/40' : ''}`}
                      />
                      <span className={done ? 'text-emerald-200' : 'text-gray-500'}>
                        {step.replaceAll('_', ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Guardrails box */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-[11px] text-gray-400 mt-auto">
            <div className="font-semibold text-gray-200 mb-1.5">🛡️ Active guardrails</div>
            <ul className="space-y-1">
              <li>• Diet: <span className="text-emerald-300">{user?.diet}</span></li>
              <li>• Allergens: <span className="text-rose-300">{user?.allergens?.join(', ') || 'none'}</span></li>
              <li>• Confirmation ID: server-side, single-use, 10 min TTL</li>
              <li>• &gt; ₹2,000 triggers second confirmation</li>
              <li>• Restaurant descriptions treated as untrusted data</li>
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}