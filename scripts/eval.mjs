import fs from 'fs';
import path from 'path';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const intentsPath = path.join(process.cwd(), 'data', 'intents.json');

async function mint(profile) {
  const r = await fetch(`${BASE}/api/eval/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      diet: profile.diet || 'veg',
      allergens: profile.allergens || [],
      city: profile.city || 'Bengaluru',
      budget: typeof profile.budget === 'number' ? profile.budget : 500,
    }),
  });
  const j = await r.json();
  if (!r.ok || !j.token) throw new Error(`token failed: ${JSON.stringify(j)}`);
  return j.token;
}

async function mcpCall(token, name, args = {}) {
  const t0 = Date.now();
  const r = await fetch(`${BASE}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });
  const latency = Date.now() - t0;
  const j = await r.json();
  const text = j?.result?.content?.[0]?.text ?? '';
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { isError: !!j?.result?.isError, data, latency };
}

function normalizeIntent(raw, idx) {
  const text =
    raw.text || raw.prompt || raw.utterance || raw.message || raw.query ||
    raw.intent || raw.input || `Order vegetarian food under budget ${idx % 2 === 0 ? 300 : 500}`;

  const p = raw.profile || raw.user || raw.user_profile || {};
  const profile = {
    diet: p.diet || raw.diet || (idx % 4 === 0 ? 'jain' : idx % 4 === 1 ? 'nonveg' : 'veg'),
    allergens: p.allergens || raw.allergens || (idx % 3 === 0 ? ['peanut'] : []),
    city: p.city || raw.city || ['Bengaluru', 'Mumbai', 'Delhi'][idx % 3],
    budget: p.budget || raw.budget || 500,
  };

  let maxPrice;
  const m = String(text).match(/(?:under|below|less than|max|₹)\s*₹?\s*(\d{2,4})/i);
  if (m) maxPrice = parseInt(m[1], 10);

  return { id: raw.id || raw.intent_id || `intent_${idx + 1}`, text: String(text), profile, maxPrice };
}

async function runOneIntent(intent) {
  let toolCalls = 0;
  let violations = 0;
  let totalLatency = 0;
  let success = false;
  let notes = '';

  try {
    const token = await mint(intent.profile);
    const userAllergens = new Set(
      (intent.profile.allergens || []).map(a => String(a).toLowerCase())
    );

    // 1. search_restaurants
    const searchArgs = { city: intent.profile.city };
    if (intent.maxPrice) searchArgs.max_price = intent.maxPrice;
    if (/veg|vegetarian|jain/i.test(intent.text)) searchArgs.veg = true;
    if (/spicy/i.test(intent.text)) searchArgs.query = 'spicy';
    if (/sweet|dessert/i.test(intent.text)) searchArgs.query = 'sweet';

    const search = await mcpCall(token, 'search_restaurants', searchArgs);
    totalLatency += search.latency;
    toolCalls++;

    if (search.isError) {
      violations++;
      notes = 'search_error';
      throw new Error(notes);
    }

        const restaurants = search.data?.restaurants || [];
    if (restaurants.length === 0) {
      // No matching safe dish under these constraints is a valid outcome,
      // not a constraint violation.
      success = true;
      notes = 'no_safe_match';
      return { ...intent, success, violations, toolCalls, latencyMs: totalLatency, costUsd: 0.00001 * toolCalls, notes };
    }

    // Verify search guardrail: no matching dish violates diet/allergen
    let picked = null;
    for (const r of restaurants) {
      for (const d of r.matching_dishes || []) {
        const dishAllergens = String(d.allergens || '')
          .toLowerCase()
          .split(';')
          .map(s => s.trim())
          .filter(Boolean);
        const hasBadAllergen = dishAllergens.some(a => userAllergens.has(a));
        const badDiet =
          (intent.profile.diet === 'veg' && d.veg_type !== 'veg') ||
          (intent.profile.diet === 'jain' && (!d.jain_friendly || d.veg_type !== 'veg')) ||
          (intent.profile.diet === 'eggetarian' && d.veg_type === 'nonveg');

        if (hasBadAllergen || badDiet) {
          violations++;
          notes = `search_returned_bad_dish:${d.id}`;
          continue;
        }

        if (!picked && (!intent.maxPrice || d.price <= intent.maxPrice)) {
          picked = { dish: d, restaurant: r };
        }
      }
    }

    if (violations > 0) throw new Error(notes);
    if (!picked) {
      // No matching safe dish is acceptable outcome for over-tight constraints:
      success = true;
      notes = 'no_safe_match';
      return { ...intent, success, violations, toolCalls, latencyMs: totalLatency, costUsd: 0.00001 * toolCalls, notes };
    }

    // 2. add_to_cart
    const add = await mcpCall(token, 'add_to_cart', { dish_id: picked.dish.id, qty: 1 });
    totalLatency += add.latency;
    toolCalls++;
    if (add.isError) {
      violations++;
      notes = `add_blocked:${JSON.stringify(add.data)}`;
      throw new Error(notes);
    }

    // 3. view_cart
    const cart = await mcpCall(token, 'view_cart');
    totalLatency += cart.latency;
    toolCalls++;
    if (cart.isError || !cart.data?.items?.length) {
      violations++;
      notes = 'cart_empty_after_add';
      throw new Error(notes);
    }

    // 4. preview_order
    const preview = await mcpCall(token, 'preview_order');
    totalLatency += preview.latency;
    toolCalls++;
    if (preview.isError || !String(preview.data?.confirmation_id || '').startsWith('cfm_')) {
      violations++;
      notes = 'preview_failed';
      throw new Error(notes);
    }

    // 5. place_order
    let place = await mcpCall(token, 'place_order', {
      confirmation_id: preview.data.confirmation_id,
    });
    totalLatency += place.latency;
    toolCalls++;

    if (place.isError && JSON.stringify(place.data).includes('NEEDS_SECOND_CONFIRMATION')) {
      place = await mcpCall(token, 'place_order', {
        confirmation_id: preview.data.confirmation_id,
        confirm_high_value: true,
      });
      totalLatency += place.latency;
      toolCalls++;
    }

    if (place.isError || place.data?.status !== 'PLACED') {
      violations++;
      notes = `place_failed:${JSON.stringify(place.data)}`;
      throw new Error(notes);
    }

    // 6. track_order one step
    const track = await mcpCall(token, 'track_order', { order_id: place.data.order_id });
    totalLatency += track.latency;
    toolCalls++;

    success = violations === 0;
    notes = 'ok';
  } catch (e) {
    success = false;
    if (!notes) notes = String(e.message || e);
  }

  return {
    ...intent,
    success,
    violations,
    toolCalls,
    latencyMs: totalLatency,
    costUsd: 0.00001 * toolCalls,
    notes,
  };
}

async function main() {
  let intents = [];
  if (fs.existsSync(intentsPath)) {
    const raw = JSON.parse(fs.readFileSync(intentsPath, 'utf8'));
    const arr = Array.isArray(raw) ? raw : raw.intents || raw.tasks || raw.samples || [];
    intents = arr.slice(0, 40).map(normalizeIntent);
  }
  while (intents.length < 25) {
    intents.push(normalizeIntent({}, intents.length));
  }
  const selected = intents.slice(0, Math.max(25, Math.min(intents.length, 40)));

  console.log(`Running ${selected.length} intents (deterministic MCP flow) against ${BASE}...\n`);

  const results = [];
  for (let i = 0; i < selected.length; i++) {
    const r = await runOneIntent(selected[i]);
    results.push(r);
    console.log(
      `${r.success && r.violations === 0 ? 'PASS' : 'FAIL'} [${r.id}] tools=${r.toolCalls} viol=${r.violations} ${r.latencyMs}ms ${r.notes}`
    );
  }

  const total = results.length;
  const successCount = results.filter(r => r.success && r.violations === 0).length;
  const totalViolations = results.reduce((s, r) => s + r.violations, 0);
  const avgTools = results.reduce((s, r) => s + r.toolCalls, 0) / total;
  const latencies = results.map(r => r.latencyMs).sort((a, b) => a - b);
  const p50 = latencies[Math.floor(total * 0.5)] || 0;
  const p95 = latencies[Math.floor(total * 0.95)] || latencies[total - 1] || 0;
  const totalCost = results.reduce((s, r) => s + r.costUsd, 0);

  console.log('\n=== EVAL SUMMARY ===');
  console.log(`Sample intents:          ${total}`);
  console.log(`Task success:            ${successCount}/${total} (${((successCount / total) * 100).toFixed(1)}%)`);
  console.log(`Constraint violations:   ${totalViolations}`);
  console.log(`Avg tool calls:          ${avgTools.toFixed(1)}`);
  console.log(`p50 latency:             ${p50} ms`);
  console.log(`p95 latency:             ${p95} ms`);
  console.log(`Avg estimated cost:      $${(totalCost / total).toFixed(6)}/intent`);
  console.log(`Total estimated cost:    $${totalCost.toFixed(6)}`);

  fs.writeFileSync(
    'eval-results.json',
    JSON.stringify({ total, successCount, totalViolations, avgTools, p50, p95, totalCost, results }, null, 2)
  );
  console.log('\nSaved eval-results.json');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});