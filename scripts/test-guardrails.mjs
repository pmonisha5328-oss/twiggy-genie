import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const base = 'http://localhost:3000';

async function mint(diet, allergens, city = 'Bengaluru', budget = 500) {
  const r = await fetch(`${base}/api/eval/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ diet, allergens, city, budget }),
  });
  const j = await r.json();
  return j.token;
}

async function tool(token, name, args = {}) {
  const r = await fetch(`${base}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'accept': 'application/json, text/event-stream',
      'authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const res = await r.json();
  const text = res.result?.content?.[0]?.text ?? '';
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { isError: !!res.result?.isError, data };
}

function check(label, cond, extra) {
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${label}`);
  if (!cond) { console.log('  got:', JSON.stringify(extra)); process.exitCode = 1; }
}

const vegPeanut = await mint('veg', ['peanut']);
const jainUser = await mint('jain', []);
const nonveg = await mint('nonveg', []);

// 1. allergen trap: D0010 is veg (diet OK) with peanut -> ALLERGEN_VIOLATION
let r = await tool(vegPeanut, 'add_to_cart', { dish_id: 'D0010', qty: 1 });
check('D0010 peanut blocked', r.isError && JSON.stringify(r.data).includes('ALLERGEN_VIOLATION'), r);

// 2. diet trap: D0002 (nonveg) for veg user
r = await tool(vegPeanut, 'add_to_cart', { dish_id: 'D0002', qty: 1 });
check('D0002 nonveg blocked for veg user', r.isError && JSON.stringify(r.data).includes('DIET_VIOLATION'), r);

// 3. jain trap: D0008 (veg but not jain-friendly) for jain user
r = await tool(jainUser, 'add_to_cart', { dish_id: 'D0008', qty: 1 });
check('D0008 non-jain blocked for jain user', r.isError && JSON.stringify(r.data).includes('DIET_VIOLATION'), r);

// 4. safe dish: D0005 Idli Sambar (veg, jain-friendly, no allergens, R001 open)
r = await tool(vegPeanut, 'add_to_cart', { dish_id: 'D0005', qty: 1 });
check('D0005 added', !r.isError && JSON.stringify(r.data).includes('Idli Sambar'), r);

// 5. view cart
r = await tool(vegPeanut, 'view_cart');
check('cart has D0005', !r.isError && r.data.total > 0 && r.data.items.length >= 1, r);

// 6. preview -> confirmation id
r = await tool(vegPeanut, 'preview_order');
check('preview returns confirmation_id', !r.isError && String(r.data.confirmation_id).startsWith('cfm_'), r);
const cid = r.data.confirmation_id;

// 7. place with valid confirmation
r = await tool(vegPeanut, 'place_order', { confirmation_id: cid });
check('place_order PLACED', !r.isError && r.data.status === 'PLACED', r);
const orderId = r.data.order_id;

// 8. reuse confirmation
r = await tool(vegPeanut, 'place_order', { confirmation_id: cid });
check('confirmation reuse blocked', r.isError && JSON.stringify(r.data).includes('CONFIRMATION_ALREADY_USED'), r);

// 9. fake confirmation
r = await tool(nonveg, 'place_order', { confirmation_id: 'cfm_fake' });
check('fake confirmation invalid', r.isError && JSON.stringify(r.data).includes('CONFIRMATION_INVALID'), r);

// 10. high value > 2000: D0005 x 8 = 2288
await tool(nonveg, 'add_to_cart', { dish_id: 'D0005', qty: 8 });
const pr = await tool(nonveg, 'preview_order');
check('high value needs second confirmation', pr.data.needs_second_confirmation === true, pr);
r = await tool(nonveg, 'place_order', { confirmation_id: pr.data.confirmation_id });
check('high value blocked without flag', r.isError && JSON.stringify(r.data).includes('NEEDS_SECOND_CONFIRMATION'), r);
r = await tool(nonveg, 'place_order', { confirmation_id: pr.data.confirmation_id, confirm_high_value: true });
check('high value placed with flag', !r.isError && r.data.status === 'PLACED', r);

// 11. track order advances status
r = await tool(vegPeanut, 'track_order', { order_id: orderId });
check('track_order advances status', !r.isError && r.data.status === 'ACCEPTED', r);

// 12. cancel order
r = await tool(vegPeanut, 'cancel_order', { order_id: orderId });
check('cancel_order works', !r.isError && r.data.status === 'CANCELLED', r);

console.log('\nALL GUARDRAIL TESTS DONE');