'use client';

import { useEffect, useRef, useState } from 'react';

type Msg = { role: 'user' | 'assistant'; content: string };

const DEMO_PROFILES = [
  {
    label: 'Veg + Peanut Allergy',
    sub: 'Bengaluru · ₹500',
    icon: 'leaf',
    accent: 'green',
    profile: { diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500, address: 'MG Road' },
  },
  {
    label: 'Pure Jain',
    sub: 'Bengaluru · ₹500',
    icon: 'shield',
    accent: 'orange',
    profile: { diet: 'jain', allergens: [], city: 'Bengaluru', budget: 500, address: 'Indiranagar' },
  },
  {
    label: 'Non-Veg Lover',
    sub: 'Mumbai · ₹500',
    icon: 'flame',
    accent: 'orange',
    profile: { diet: 'nonveg', allergens: [], city: 'Mumbai', budget: 500, address: 'Bandra' },
  },
  {
    label: 'Eggetarian',
    sub: 'Delhi · ₹500',
    icon: 'egg',
    accent: 'green',
    profile: { diet: 'eggetarian', allergens: [], city: 'Delhi', budget: 500, address: 'Connaught Place' },
  },
];

const ALLERGEN_CHIPS = ['peanut', 'dairy', 'gluten', 'tree_nut', 'soy', 'egg', 'shellfish'];
const ORDER_STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
};

function cleanDisplayText(s: string) {
  return s.replace(/\[PENDING_(?:REMOVE|SWAP|QTY):[^\]]+\]/g, '').trim();
}

function Icon({ name, className = 'w-4 h-4' }: { name: string; className?: string }) {
  const common = {
    className,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    viewBox: '0 0 24 24',
  };
  switch (name) {
    case 'leaf':
      return (
        <svg {...common}>
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'flame':
      return (
        <svg {...common}>
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5Z" />
        </svg>
      );
    case 'egg':
      return (
        <svg {...common}>
          <path d="M12 22c4.97 0 7-4.03 7-10 0-5-3-10-7-10S5 7 5 12c0 5.97 2.03 10 7 10Z" />
        </svg>
      );
    case 'sparkles':
      return (
        <svg {...common}>
          <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z" />
        </svg>
      );
    case 'pin':
      return (
        <svg {...common}>
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      );
    case 'rupee':
      return (
        <svg {...common}>
          <path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4 4 0 0 0 0-8" />
        </svg>
      );
    case 'alert':
      return (
        <svg {...common}>
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
          <path d="M12 9v4M12 17h.01" />
        </svg>
      );
    case 'cart':
      return (
        <svg {...common}>
          <circle cx="8" cy="21" r="1" />
          <circle cx="19" cy="21" r="1" />
          <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="M20 6 9 17l-5-5" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
      );
    case 'mic':
      return (
        <svg {...common}>
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8" />
        </svg>
      );
    case 'speaker':
      return (
        <svg {...common}>
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
        </svg>
      );
  }
}

export default function Home() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  const [authTab, setAuthTab] = useState<'signup' | 'login'>('signup');
  const [demoLoading, setDemoLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [accountExists, setAccountExists] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Direct signup with allergens + default budget
  const [suName, setSuName] = useState('');
  const [suEmail, setSuEmail] = useState('');
  const [suPhone, setSuPhone] = useState('');
  const [suCity, setSuCity] = useState('Bangalore');
  const [suAddress, setSuAddress] = useState('');
  const [suPassword, setSuPassword] = useState('');
  const [suDiet, setSuDiet] = useState('veg');
  const [suAllergens, setSuAllergens] = useState('');
  const [suBudget, setSuBudget] = useState<number>(500);

  // Chat / Cart
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [metaInfo, setMetaInfo] = useState<string | null>(null);
  const [cart, setCart] = useState<any>({ items: [], total: 0 });
  const [cartBusy, setCartBusy] = useState(false);
  const [lastOrder, setLastOrder] = useState<{ id: string; status: string; total: number } | null>(null);
  const [usual, setUsual] = useState<any>(null);
  const [weatherHint, setWeatherHint] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<{ text: string; icon: string }[]>([]);
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [listening, setListening] = useState(false);
  const [groupModal, setGroupModal] = useState<{ code: string; url: string; restaurant: string } | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const sseRef = useRef<EventSource | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('twiggy_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.token) {
          setToken(parsed.token);
          setUser(parsed.user || null);
          refreshCart(parsed.token);
          refreshUsual(parsed.token);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Time of day + weather suggestions
  useEffect(() => {
    const hr = new Date().getHours();
    const meal = hr < 11 ? 'breakfast' : hr < 16 ? 'lunch' : hr < 19 ? 'snacks' : 'dinner';
    const cityKey = (user?.city || 'Bengaluru').toLowerCase();
    const coords = CITY_COORDS[cityKey] || CITY_COORDS.bengaluru;

    const base =
      meal === 'breakfast'
        ? [
            { text: "order something light breakfast under ₹300, I'm vegetarian", icon: 'sparkles' },
            { text: "order something spicy under ₹300, no peanuts, I'm vegetarian", icon: 'flame' },
            { text: 'mera usual order karo', icon: 'clock' },
          ]
        : meal === 'lunch'
          ? [
              { text: 'order a full veg meal under ₹400', icon: 'cart' },
              { text: "order something spicy under ₹300, I'm vegetarian", icon: 'flame' },
              { text: 'kuch chatpata under ₹300 veg', icon: 'flame' },
            ]
          : meal === 'snacks'
            ? [
                { text: "order something sweet under ₹200, I'm vegetarian", icon: 'sparkles' },
                { text: "order something spicy under ₹300, no peanuts, I'm vegetarian", icon: 'flame' },
                { text: 'mera usual order karo', icon: 'clock' },
              ]
            : [
                { text: "order something spicy under ₹300, no peanuts, I'm vegetarian", icon: 'flame' },
                { text: 'order something sweet under ₹300', icon: 'sparkles' },
                { text: 'mera usual order karo', icon: 'clock' },
              ];

    setSuggestions(base);

    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current_weather=true`
    )
      .then(r => r.json())
      .then(j => {
        const temp = j?.current_weather?.temperature;
        const code = j?.current_weather?.weathercode;
        if (temp != null) {
          const rainy = code >= 51;
          const label = rainy ? '🌧️ Rainy' : temp >= 30 ? '☀️ Hot' : temp <= 22 ? '❄️ Cool' : '🌤️ Pleasant';
          setWeatherHint(`${label} · ${Math.round(temp)}°C in ${user?.city || 'Bengaluru'} · ${meal} picks`);
        }
      })
      .catch(() => {
        setWeatherHint(`🕒 ${meal} picks in ${user?.city || 'Bengaluru'}`);
      });
  }, [user?.city]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // G3: SSE live tracking when an order is placed
  useEffect(() => {
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    if (!lastOrder?.id || !token) return;

    const es = new EventSource(
      `/api/orders/${lastOrder.id}/stream?token=${encodeURIComponent(token)}`
    );
    sseRef.current = es;

    es.onmessage = ev => {
      try {
        const data = JSON.parse(ev.data);
        if (data.status) {
          setLastOrder(prev =>
            prev && prev.id === data.order_id ? { ...prev, status: data.status } : prev
          );
          if (!data.initial) {
            setMessages(prev => [
              ...prev,
              {
                role: 'assistant',
                content: `📦 Live order update — Order #${String(data.order_id).slice(0, 8)} is now **${data.status.replaceAll('_', ' ')}**`,
              },
            ]);
          }
        }
      } catch {
        // ignore
      }
    };
    es.onerror = () => {};

    return () => {
      es.close();
    };
  }, [lastOrder?.id, token]);

  useEffect(() => {
    return () => {
      if (sseRef.current) sseRef.current.close();
    };
  }, []);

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

  async function updateCartAction(
    action: 'set_qty' | 'increment' | 'decrement' | 'remove' | 'clear',
    dishId?: string,
    qty?: number
  ) {
    if (!token) return;
    setCartBusy(true);
    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, action, dishId, qty }),
      });
      const j = await res.json();
      if (res.ok) {
        setCart({ items: j.items || [], total: j.total || 0 });
      }
    } finally {
      setCartBusy(false);
    }
  }

  async function refreshUsual(tokenArg?: string) {
    const t = tokenArg || token;
    if (!t) return;
    try {
      const res = await fetch('/api/memory/usual', {
        headers: { authorization: `Bearer ${t}` },
      });
      const j = await res.json();
      if (j?.hasUsual) setUsual(j);
      else setUsual(null);
    } catch {
      // ignore
    }
  }

  function saveSession(tok: string, u: any) {
    localStorage.setItem('twiggy_session', JSON.stringify({ token: tok, user: u }));
  }

  function toggleAllergenChip(chip: string) {
    const list = suAllergens.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    if (list.includes(chip)) {
      setSuAllergens(list.filter(x => x !== chip).join(', '));
    } else {
      setSuAllergens([...list, chip].join(', '));
    }
  }

  async function oneClickDemo(profile: any) {
    setDemoLoading(true);
    setAuthError('');
    setMessages([]);
    setLastOrder(null);
    setMetaInfo(null);
    setUsual(null);
    setCart({ items: [], total: 0 });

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
      const u = {
        id: json.user_id,
        name: `Demo ${profile.diet}`,
        ...profile,
        email: `demo_${profile.diet}@twiggy.ai`,
      };
      saveSession(json.token, u);
      setToken(json.token);
      setUser(u);
      refreshCart(json.token);
      refreshUsual(json.token);
    } finally {
      setDemoLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: loginId, password: loginPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.token) {
        setAuthError(json.error || 'Invalid credentials');
        return;
      }
      setMessages([]);
      setLastOrder(null);
      setMetaInfo(null);
      setUsual(null);
      setCart({ items: [], total: 0 });

      saveSession(json.token, json.user);
      setToken(json.token);
      setUser(json.user);
      refreshCart(json.token);
      refreshUsual(json.token);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCompleteSignup(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAccountExists(false);
    if (!suName.trim() || !suEmail.trim() || !suPhone.trim() || !suCity.trim()) {
      setAuthError('Please fill Name, Email, Phone Number and Location');
      return;
    }
    if (suPassword.length < 4) {
      setAuthError('Password must be at least 4 characters');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/auth/complete-signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: suName,
          email: suEmail,
          phone: suPhone,
          city: suCity,
          address: suAddress || suCity,
          password: suPassword,
          diet: suDiet,
          allergens: suAllergens,
          budget: Number(suBudget) || 500,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.token) {
        if (json.error === 'ACCOUNT_ALREADY_EXISTS') {
          setAccountExists(true);
          setAuthError('Account already exists for this email or phone. Please log in.');
        } else {
          setAuthError(json.detail || json.error || 'Signup failed');
        }
        return;
      }
      setMessages([]);
      setLastOrder(null);
      setMetaInfo(null);
      setUsual(null);
      setCart({ items: [], total: 0 });

      saveSession(json.token, json.user);
      setToken(json.token);
      setUser(json.user);
      refreshCart(json.token);
      refreshUsual(json.token);
    } finally {
      setAuthBusy(false);
    }
  }

  function switchToLogin() {
    setAuthTab('login');
    setLoginId(suEmail || suPhone || '');
    setLoginPassword('');
    setAuthError('');
    setAccountExists(false);
  }

  function logout() {
    if (sseRef.current) sseRef.current.close();
    localStorage.removeItem('twiggy_session');
    setToken(null);
    setUser(null);
    setMessages([]);
    setLastOrder(null);
    setMetaInfo(null);
    setUsual(null);
    setCart({ items: [], total: 0 });
    setAuthTab('signup');
    setSuPassword('');
    setLoginId('');
    setLoginPassword('');
    setAuthError('');
    setAccountExists(false);
  }

  function speak(text: string) {
    if (!voiceOutput || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const clean = text.replace(/[*_`#]/g, '').replace(/\n+/g, ' ');
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'en-IN';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  function startVoiceInput() {
    if (typeof window === 'undefined') return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      alert('Voice input is not supported in this browser. Try Chrome/Edge.');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (e: any) => {
      const transcript = e?.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput(transcript);
        sendMessage(undefined, transcript);
      }
    };
    rec.start();
  }

  async function startGroupOrder() {
    if (!token) return;
    let restaurantId = cart?.items?.[0]?.restaurant_id;
    if (!restaurantId) {
      const res = await callMcp(token, 'search_restaurants', {
        city: user?.city || 'Bengaluru',
        max_price: 300,
      });
      restaurantId = res?.restaurants?.[0]?.id;
    }
    if (!restaurantId) {
      alert('No open restaurant found to start group order.');
      return;
    }
    const res = await fetch('/api/group/create', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, restaurant_id: restaurantId }),
    });
    const j = await res.json();
    if (!res.ok || !j.code) {
      alert(j.error || 'Could not create group order');
      return;
    }
    const url = `${window.location.origin}/group/${j.code}`;
    setGroupModal({ code: j.code, url, restaurant: j.restaurant_name || restaurantId });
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
    setMetaInfo(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, messages: nextMessages.slice(0, -1) }),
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
      let assistantBuffer = '';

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
            assistantBuffer += evt.text;
            setMessages(prev => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last && last.role === 'assistant') {
                copy[copy.length - 1] = { ...last, content: last.content + evt.text };
              }
              return copy;
            });
          } else if (evt.type === 'tool_result') {
            if (evt.name === 'place_order' && evt.result?.order_id) {
              setLastOrder({
                id: evt.result.order_id,
                status: evt.result.status || 'PLACED',
                total: evt.result.total || 0,
              });
              refreshUsual();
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

      if (assistantBuffer) speak(assistantBuffer);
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

  // ---------- AUTH SCREEN ----------
  if (!token) {
    return (
      <main className="min-h-screen bg-[#FFF8F0] text-slate-900 flex items-center justify-center p-4 md:p-8 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-[#FC8019]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-[#60B246]/15 blur-3xl" />

        <div className="relative z-10 grid w-full max-w-6xl gap-8 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FC8019]/10 border border-[#FC8019]/25 px-3 py-1 text-xs font-bold text-[#E46E0D]">
              <span className="h-2 w-2 rounded-full bg-[#60B246] animate-pulse" />
              AI FOOD ORDERING OVER MCP
            </div>
            <h1 className="text-4xl md:text-6xl font-black tracking-tight text-slate-900 leading-[1.08]">
              Hungry? Let{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FC8019] to-[#FF5200]">
                Twiggy Genie
              </span>{' '}
              order for you.
            </h1>
            <p className="text-slate-600 max-w-xl text-base md:text-lg">
              Natural-language ordering from any MCP assistant or our web app. 8 MCP tools, code-level allergen &amp; Jain/Veg guardrails, single-use confirmation IDs, live cart &amp; order tracking.
            </p>

            <div className="grid sm:grid-cols-2 gap-3 pt-2 max-w-xl">
              <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-3.5 flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#60B246]/15 text-[#1BA672] flex items-center justify-center shrink-0">
                  <Icon name="shield" className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900">Code-level Guardrails</div>
                  <div className="text-xs text-slate-500">Allergen, diet &amp; ₹2,000 traps blocked server-side</div>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-3.5 flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#FC8019]/15 text-[#FC8019] flex items-center justify-center shrink-0">
                  <Icon name="check" className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900">Confirmation ID State Machine</div>
                  <div className="text-xs text-slate-500">Single-use, cart-hash bound, 10-min TTL</div>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-3.5 flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#FC8019]/15 text-[#FC8019] flex items-center justify-center shrink-0">
                  <Icon name="cart" className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900">8 Typed MCP Tools</div>
                  <div className="text-xs text-slate-500">Search, menu, cart, preview, place, track, cancel</div>
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-3.5 flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-[#60B246]/15 text-[#1BA672] flex items-center justify-center shrink-0">
                  <Icon name="flame" className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900">Voice + Hinglish + Group Orders</div>
                  <div className="text-xs text-slate-500">Speak to order, share group link, usual memory</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 shadow-xl shadow-orange-500/5 p-6">
            <div className="mb-4">
              <div className="text-base font-extrabold text-slate-900">Try 1-Click Demo</div>
              <div className="text-xs text-slate-500 mb-3">Instant eval profiles — no signup needed</div>
              <div className="grid grid-cols-2 gap-2.5">
                {DEMO_PROFILES.map(p => (
                  <button
                    key={p.label}
                    type="button"
                    disabled={demoLoading}
                    onClick={() => oneClickDemo(p.profile)}
                    className={`group rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md disabled:opacity-50 ${
                      p.accent === 'green'
                        ? 'border-[#60B246]/30 bg-[#60B246]/[0.07] hover:border-[#60B246]'
                        : 'border-[#FC8019]/30 bg-[#FC8019]/[0.07] hover:border-[#FC8019]'
                    }`}
                  >
                    <div
                      className={`h-8 w-8 rounded-xl flex items-center justify-center mb-2 ${
                        p.accent === 'green' ? 'bg-[#60B246] text-white' : 'bg-[#FC8019] text-white'
                      }`}
                    >
                      <Icon name={p.icon} className="w-4 h-4" />
                    </div>
                    <div className="font-bold text-xs text-slate-900">{p.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{p.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 my-4">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-medium text-slate-400">or sign up / log in</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="flex gap-2 mb-4 bg-slate-100 p-1 rounded-xl w-fit">
              <button
                type="button"
                onClick={() => { setAuthTab('signup'); setAuthError(''); setAccountExists(false); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  authTab === 'signup' ? 'bg-[#FC8019] text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                Sign up
              </button>
              <button
                type="button"
                onClick={() => { setAuthTab('login'); setAuthError(''); setAccountExists(false); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  authTab === 'login' ? 'bg-[#FC8019] text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                Log in
              </button>
            </div>

            {authTab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-2.5">
                <input
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20"
                  placeholder="Email or Phone number"
                  value={loginId}
                  onChange={e => setLoginId(e.target.value)}
                />
                <input
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20"
                  placeholder="Password"
                  type="password"
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                />
                {authError && (
                  <div className="rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs px-3 py-2">
                    {authError}
                  </div>
                )}
                <button
                  disabled={authBusy}
                  className="w-full rounded-xl bg-gradient-to-r from-[#FC8019] to-[#FF5200] text-white font-bold py-2.5 text-sm hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-60"
                  type="submit"
                >
                  {authBusy ? 'Logging in…' : 'Log in'}
                </button>
              </form>
            )}

            {authTab === 'signup' && (
              <form onSubmit={handleCompleteSignup} className="space-y-2.5">
                <input
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Full Name *"
                  value={suName}
                  onChange={e => setSuName(e.target.value)}
                />
                <input
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Email ID *"
                  type="email"
                  value={suEmail}
                  onChange={e => setSuEmail(e.target.value)}
                />
                <input
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Phone Number *"
                  value={suPhone}
                  onChange={e => setSuPhone(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                    placeholder="Location / City *"
                    value={suCity}
                    onChange={e => setSuCity(e.target.value)}
                  />
                  <input
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                    placeholder="Area / Place"
                    value={suAddress}
                    onChange={e => setSuAddress(e.target.value)}
                  />
                </div>
                <input
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="Set Password (min 4 chars) *"
                  type="password"
                  value={suPassword}
                  onChange={e => setSuPassword(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                    value={suDiet}
                    onChange={e => setSuDiet(e.target.value)}
                  >
                    <option value="veg">veg</option>
                    <option value="jain">jain</option>
                    <option value="eggetarian">eggetarian</option>
                    <option value="nonveg">nonveg</option>
                  </select>
                  <input
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                    placeholder="Default Budget ₹"
                    type="number"
                    min={50}
                    max={5000}
                    value={suBudget}
                    onChange={e => setSuBudget(Number(e.target.value))}
                  />
                </div>
                <div>
                  <input
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm"
                    placeholder="Allergens (comma separated, e.g. peanut, dairy)"
                    value={suAllergens}
                    onChange={e => setSuAllergens(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {ALLERGEN_CHIPS.map(chip => {
                      const active = suAllergens.split(',').map(s => s.trim().toLowerCase()).includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleAllergenChip(chip)}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition ${
                            active
                              ? 'bg-red-600 text-white border-red-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-red-300'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {accountExists && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-2 flex items-center justify-between gap-2">
                    <span>Account already exists.</span>
                    <button type="button" onClick={switchToLogin} className="font-bold underline text-[#E46E0D]">
                      Log in instead
                    </button>
                  </div>
                )}
                {authError && !accountExists && (
                  <div className="rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs px-3 py-2">
                    {authError}
                  </div>
                )}
                <button
                  disabled={authBusy}
                  className="w-full rounded-xl bg-gradient-to-r from-[#FC8019] to-[#FF5200] text-white font-bold py-2.5 text-sm hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-60"
                  type="submit"
                >
                  {authBusy ? 'Creating account…' : 'Create Account & Login'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  }

  const budgetPct = user?.budget ? Math.min(100, Math.round(((cart?.total || 0) / user.budget) * 100)) : 0;
  const highValue = (cart?.total || 0) > 2000;

  // Pending confirmation detection for remove / swap / qty / order
  const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant');
  const cfmInLast = lastAssistant?.content?.match(/cfm_[0-9a-f-]{36}/i);
  const pendingRemoveInLast = lastAssistant?.content?.match(/\[PENDING_REMOVE:([^:\]]+):([^\]]*)\]/);
  const pendingSwapInLast = lastAssistant?.content?.match(/\[PENDING_SWAP:([^:\]]+):([^:\]]+):(\d+):([^:\]]*):([^\]]*)\]/);
  const pendingQtyInLast = lastAssistant?.content?.match(/\[PENDING_QTY:([^:\]]+):(\d+):([^\]]*)\]/);

  const pendingKind = pendingRemoveInLast
    ? 'remove'
    : pendingSwapInLast
      ? 'swap'
      : pendingQtyInLast
        ? 'qty'
        : null;
  const awaitingConfirm = Boolean(cfmInLast) && !lastOrder && !pendingKind;

  return (
    <main className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#FC8019] to-[#FF5200] flex items-center justify-center text-white font-black text-xl shadow-md shadow-orange-500/25">
            T
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-slate-900 leading-tight flex items-center gap-2">
              Twiggy Genie
              <span className="inline-flex items-center gap-1 rounded-full border border-[#60B246]/30 bg-[#60B246]/10 px-2.5 py-0.5 text-[10px] text-[#1BA672] font-bold">
                <span className="h-1.5 w-1.5 rounded-full bg-[#60B246]" />
                MCP · 8 tools
              </span>
            </div>
            <div className="text-[11px] text-slate-500 truncate">{user?.name || user?.email || 'user@twiggy.ai'}</div>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#60B246]/30 bg-[#60B246]/10 px-3 py-1 font-semibold text-[#1BA672]">
            <Icon name="leaf" className="w-3.5 h-3.5" />
            {user?.diet}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700">
            <Icon name="pin" className="w-3.5 h-3.5 text-[#FC8019]" />
            {user?.city}
          </span>
          {user?.allergens?.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 font-semibold text-red-600">
              <Icon name="alert" className="w-3.5 h-3.5" />
              {user.allergens.join(', ')}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FC8019]/30 bg-[#FC8019]/10 px-3 py-1 font-semibold text-[#E46E0D]">
            <Icon name="rupee" className="w-3.5 h-3.5" />
            {user?.budget}
          </span>
          <button
            type="button"
            onClick={() => setVoiceOutput(v => !v)}
            title="Read replies aloud"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold border transition ${
              voiceOutput
                ? 'bg-[#60B246] text-white border-[#60B246]'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            <Icon name="speaker" className="w-3.5 h-3.5" />
            {voiceOutput ? 'Voice ON' : 'Voice OFF'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={startGroupOrder}
            className="text-xs font-bold px-3 py-2 rounded-xl bg-[#FC8019]/10 text-[#E46E0D] border border-[#FC8019]/30 hover:bg-[#FC8019]/20 transition inline-flex items-center gap-1.5"
          >
            <Icon name="users" className="w-3.5 h-3.5" />
            Group Order
          </button>
          <button
            type="button"
            onClick={logout}
            className="text-xs font-bold px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 max-w-[1440px] w-full mx-auto">
        <section className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
            {messages.length === 0 && (
              <div className="mx-auto max-w-2xl text-center py-8">
                <div className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#FC8019] to-[#FF5200] text-white shadow-lg shadow-orange-500/25 mb-4">
                  <Icon name="sparkles" className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-black text-slate-900">What are you craving today?</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Guardrails active for <span className="font-bold text-[#1BA672]">{user?.diet}</span>
                  {user?.allergens?.length ? (
                    <>
                      {' '}· avoiding <span className="font-bold text-red-600">{user.allergens.join(', ')}</span>
                    </>
                  ) : null}
                </p>

                {weatherHint && (
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600">
                    {weatherHint}
                  </div>
                )}

                {usual?.hasUsual && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => sendMessage(undefined, 'mera usual order karo')}
                      className="inline-flex items-center gap-2 rounded-2xl bg-[#60B246]/10 border border-[#60B246]/40 px-4 py-2.5 text-sm font-bold text-[#1BA672] hover:bg-[#60B246]/20 transition"
                    >
                      🔁 Your usual from {usual.restaurant_name}? · ₹{usual.total}
                    </button>
                  </div>
                )}

                <div className="mt-6 grid sm:grid-cols-3 gap-3 text-left">
                  {suggestions.map(s => (
                    <button
                      key={s.text}
                      type="button"
                      onClick={() => sendMessage(undefined, s.text)}
                      className="group rounded-2xl bg-white border border-slate-200 p-3.5 hover:border-[#FC8019] hover:shadow-md transition text-left"
                    >
                      <div className="h-8 w-8 rounded-xl bg-[#FC8019]/10 text-[#FC8019] flex items-center justify-center mb-2">
                        <Icon name={s.icon} className="w-4 h-4" />
                      </div>
                      <div className="text-xs font-semibold text-slate-800 leading-snug">{s.text}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {metaInfo && (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#E46E0D] bg-[#FC8019]/10 border border-[#FC8019]/25 rounded-full px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FC8019] animate-pulse" />
                {metaInfo}
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role === 'assistant' && (
                  <div className="h-9 w-9 shrink-0 rounded-2xl bg-gradient-to-br from-[#FC8019] to-[#FF5200] text-white flex items-center justify-center shadow-sm">
                    <Icon name="sparkles" className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`p-3.5 rounded-2xl max-w-[85%] whitespace-pre-wrap text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-gradient-to-r from-[#FC8019] to-[#FF5200] text-white rounded-br-md shadow-md shadow-orange-500/15 font-medium'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md shadow-sm'
                  }`}
                >
                  {m.role === 'assistant'
                    ? cleanDisplayText(m.content) || (sending && i === messages.length - 1 ? 'Searching safe dishes…' : '')
                    : m.content}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {(awaitingConfirm || pendingKind) && !sending && (
            <div className="px-4 md:px-6 pb-2 flex items-center justify-between gap-3 bg-[#F7F8FA]">
              <div className="text-xs text-slate-600">
                {pendingKind === 'remove'
                  ? 'Confirm before dropping the item from your cart.'
                  : pendingKind === 'swap'
                    ? 'Confirm before swapping the cart item.'
                    : pendingKind === 'qty'
                      ? 'Confirm quantity update in your cart.'
                      : 'Preview ready — confirm to place order with the server-minted confirmation ID.'}
              </div>
              <div className="flex items-center gap-2">
                {pendingKind && (
                  <button
                    type="button"
                    onClick={() => sendMessage(undefined, 'no, keep it')}
                    className="shrink-0 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs px-3.5 py-2 transition"
                  >
                    No, keep
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    sendMessage(
                      undefined,
                      pendingKind === 'remove'
                        ? 'yes, remove it'
                        : pendingKind === 'swap'
                          ? 'yes, swap it'
                          : pendingKind === 'qty'
                            ? 'yes, update quantity'
                            : 'yes, confirm and place order'
                    )
                  }
                  className={`shrink-0 rounded-xl text-white font-bold text-xs px-4 py-2 shadow-sm transition inline-flex items-center gap-1.5 ${
                    pendingKind === 'remove'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-[#60B246] hover:bg-[#1BA672]'
                  }`}
                >
                  <Icon name="check" className="w-3.5 h-3.5" />
                  {pendingKind === 'remove'
                    ? 'Yes, drop item'
                    : pendingKind === 'swap'
                      ? 'Yes, swap item'
                      : pendingKind === 'qty'
                        ? 'Yes, update qty'
                        : 'Yes, place order'}
                </button>
              </div>
            </div>
          )}

          <form onSubmit={sendMessage} className="border-t border-slate-200 p-3 md:p-4 bg-white flex gap-2">
            <button
              type="button"
              onClick={startVoiceInput}
              title="Speak to order"
              className={`shrink-0 rounded-2xl px-3.5 border transition ${
                listening
                  ? 'bg-red-600 text-white border-red-600 animate-pulse'
                  : 'bg-slate-50 border-slate-200 text-[#FC8019] hover:bg-[#FC8019]/10'
              }`}
            >
              <Icon name="mic" className="w-5 h-5" />
            </button>
            <input
              className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20"
              placeholder={
                sending
                  ? 'Genie is searching safe dishes…'
                  : 'Type or speak… e.g. kuch chatpata under ₹300, veg / make it two / remove brownie'
              }
              value={input}
              onChange={e => setInput(e.target.value)}
              disabled={sending}
            />
            <button
              type="submit"
              className="bg-gradient-to-r from-[#FC8019] to-[#FF5200] text-white px-6 rounded-2xl font-extrabold text-sm disabled:opacity-50 shadow-md shadow-orange-500/20 hover:opacity-95 transition"
              disabled={sending || !input.trim()}
            >
              Send
            </button>
          </form>
        </section>

        <aside className="w-84 border-l border-slate-200 bg-white p-4 overflow-y-auto hidden lg:flex flex-col gap-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <span className="h-8 w-8 rounded-xl bg-[#FC8019]/10 text-[#FC8019] flex items-center justify-center">
                  <Icon name="cart" className="w-4 h-4" />
                </span>
                Live Cart
                {cart?.items?.length > 0 && (
                  <span className="rounded-full bg-[#60B246] text-white text-[10px] font-bold px-2 py-0.5">
                    {cart.items.reduce((s: number, it: any) => s + it.qty, 0)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {cart?.items?.length > 0 && (
                  <button
                    type="button"
                    disabled={cartBusy}
                    onClick={() => updateCartAction('clear')}
                    className="text-[11px] font-bold px-2 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition disabled:opacity-50"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => refreshCart()}
                  className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                >
                  Refresh
                </button>
              </div>
            </div>

            {cart?.items?.length ? (
              <div className="space-y-2">
                {cart.items.map((it: any) => (
                  <div key={it.dish_id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-sm text-slate-900">{it.name}</div>
                      <button
                        type="button"
                        disabled={cartBusy}
                        onClick={() => updateCartAction('remove', it.dish_id)}
                        className="text-[11px] font-bold text-red-600 hover:bg-red-50 px-2 py-0.5 rounded-lg border border-red-200 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                        <button
                          type="button"
                          disabled={cartBusy}
                          onClick={() =>
                            it.qty <= 1
                              ? updateCartAction('remove', it.dish_id)
                              : updateCartAction('decrement', it.dish_id)
                          }
                          className="px-2.5 py-1 text-sm font-black text-[#FC8019] hover:bg-[#FC8019]/10 disabled:opacity-50"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={it.qty}
                          disabled={cartBusy}
                          onChange={e => {
                            const v = parseInt(e.target.value, 10);
                            if (!Number.isNaN(v)) updateCartAction('set_qty', it.dish_id, v);
                          }}
                          className="w-10 text-center text-xs font-bold bg-transparent focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={cartBusy}
                          onClick={() => updateCartAction('increment', it.dish_id)}
                          className="px-2.5 py-1 text-sm font-black text-[#60B246] hover:bg-[#60B246]/10 disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>

                      <div className="text-slate-500">
                        × ₹{it.unit_price} ={' '}
                        <span className="text-[#E46E0D] font-extrabold">₹{it.line_total}</span>
                      </div>
                    </div>
                  </div>
                ))}

                <div className="pt-2 border-t border-dashed border-slate-200 flex items-center justify-between font-extrabold text-base">
                  <span className="text-slate-800">Total</span>
                  <span className={highValue ? 'text-red-600' : 'text-[#1BA672]'}>₹{cart.total}</span>
                </div>

                {user?.budget && (
                  <div className="mt-2">
                    <div className="flex justify-between text-[10px] font-semibold text-slate-500 mb-1">
                      <span>Budget usage</span>
                      <span>
                        ₹{cart.total} / ₹{user.budget}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          highValue ? 'bg-red-500' : budgetPct > 80 ? 'bg-[#FC8019]' : 'bg-[#60B246]'
                        }`}
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                    {highValue && (
                      <div className="mt-1.5 text-[10px] font-bold text-red-600">
                        Above ₹2,000 — second confirmation required at checkout
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-slate-500 text-xs rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                Cart is empty — ask Genie to find something safe for you.
              </div>
            )}
          </div>

          {lastOrder && (
            <div className="rounded-2xl border border-[#60B246]/35 bg-[#60B246]/[0.06] p-3.5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-extrabold text-[#1BA672] flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#60B246] animate-pulse" />
                  Live Order Tracking (SSE)
                </div>
                <button
                  type="button"
                  onClick={advanceOrder}
                  className="text-[11px] px-2.5 py-1.5 rounded-lg bg-[#60B246] hover:bg-[#1BA672] text-white font-bold transition"
                >
                  Advance
                </button>
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                Order #{lastOrder.id.slice(0, 8)} · ₹{lastOrder.total}
              </div>
              <div className="mt-3 space-y-2">
                {ORDER_STEPS.map((step, idx) => {
                  const curIdx = ORDER_STEPS.indexOf(lastOrder.status);
                  const done = curIdx >= idx;
                  const active = curIdx === idx;
                  return (
                    <div key={step} className="flex items-center gap-2 text-[11px]">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          done ? 'bg-[#60B246]' : 'bg-slate-300'
                        } ${active ? 'ring-2 ring-[#60B246]/30' : ''}`}
                      />
                      <span className={`font-bold ${done ? 'text-[#1BA672]' : 'text-slate-400'}`}>
                        {step.replaceAll('_', ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-600 mt-auto">
            <div className="font-extrabold text-slate-800 mb-1.5 flex items-center gap-1.5">
              <Icon name="shield" className="w-3.5 h-3.5 text-[#60B246]" />
              Active Guardrails &amp; Features
            </div>
            <ul className="space-y-1">
              <li>
                • Diet: <span className="font-bold text-[#1BA672]">{user?.diet}</span>
              </li>
              <li>
                • Allergens:{' '}
                <span className="font-bold text-red-600">{user?.allergens?.join(', ') || 'none'}</span>
              </li>
              <li>• Confirmation ID: single-use, 10 min TTL</li>
              <li>• &gt; ₹2,000 second confirmation</li>
              <li>• Usual order memory + Group link + Voice/Hinglish</li>
            </ul>
          </div>
        </aside>
      </div>

      {groupModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="text-lg font-extrabold text-slate-900">👥 Group Order Started</div>
            <div className="text-xs text-slate-500 mt-1">
              Restaurant: <span className="font-bold text-slate-800">{groupModal.restaurant}</span> · Code:{' '}
              <span className="font-mono font-bold text-[#E46E0D]">{groupModal.code}</span>
            </div>
            <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 font-mono text-[11px] break-all">
              {groupModal.url}
            </div>
            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(groupModal.url);
                  alert('Link copied! Share with friends.');
                }}
                className="flex-1 rounded-xl bg-gradient-to-r from-[#FC8019] to-[#FF5200] text-white font-bold py-2.5 text-xs"
              >
                Copy Share Link
              </button>
              <a
                href={groupModal.url}
                target="_blank"
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Open
              </a>
              <button
                type="button"
                onClick={() => setGroupModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}