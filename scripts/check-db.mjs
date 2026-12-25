import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';

// --- Robustly load DATABASE_URL from .env.local ---
function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) {
    console.error('ERROR: .env.local file not found at', envPath);
    process.exit(1);
  }
  const raw = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
  let dbUrl = process.env.DATABASE_URL || '';

  if (!dbUrl) {
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key === 'DATABASE_URL') dbUrl = val;
    }
  }

  dbUrl = (dbUrl || '').trim();
  if (!dbUrl) {
    console.error('ERROR: DATABASE_URL is missing or empty in .env.local');
    console.error('Check .env.local line: DATABASE_URL=postgresql://...');
    process.exit(1);
  }
  return dbUrl;
}

const url = loadEnvLocal();
const safeUrl = url.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@');
console.log('Loaded DATABASE_URL:', safeUrl.slice(0, 80), '| length:', url.length);

const pool = new Pool({ connectionString: url });

try {
  // 1. open/closed counts
  const counts = await pool.query(
    'select is_open, count(*)::int as c from restaurants group by is_open order by is_open'
  );
  console.log('\n=== OPEN/CLOSED COUNTS ===');
  console.table(counts.rows);

  // 2. R001 / R003
  const sample = await pool.query(
    "select id, name, city, is_open from restaurants where id in ('R001','R003')"
  );
  console.log('\n=== R001 / R003 ===');
  console.table(sample.rows);

  // 3. First 10 open restaurants with dishes
  const openDishes = await pool.query(`
    select r.id as restaurant_id, r.name as restaurant_name, r.city, r.is_open,
           d.id as dish_id, d.name as dish_name, d.veg_type, d.jain_friendly, d.allergens, d.price
    from restaurants r
    join dishes d on d.restaurant_id = r.id
    where r.is_open = true
    limit 10
  `);
  console.log('\n=== OPEN RESTAURANT DISHES (first 10) ===');
  console.table(openDishes.rows);

  // 4. Safe veg/Jain dish (no allergens) at an open restaurant
  const safe = await pool.query(`
    select r.id as restaurant_id, r.name as restaurant_name, r.city,
           d.id as dish_id, d.name as dish_name, d.price, d.prep_minutes
    from restaurants r
    join dishes d on d.restaurant_id = r.id
    where r.is_open = true
      and d.veg_type = 'veg'
      and d.jain_friendly = true
      and (d.allergens is null or d.allergens = '')
    limit 5
  `);
  console.log('\n=== SAFE VEG/JAIN DISHES AT OPEN RESTAURANTS ===');
  console.table(safe.rows);

  // 5. Peanut dish at an open restaurant
  const peanut = await pool.query(`
    select r.id as restaurant_id, r.name as restaurant_name, r.city,
           d.id as dish_id, d.name, d.allergens, d.veg_type
    from restaurants r
    join dishes d on d.restaurant_id = r.id
    where r.is_open = true and d.allergens ilike '%peanut%'
    limit 5
  `);
  console.log('\n=== PEANUT DISHES AT OPEN RESTAURANTS ===');
  console.table(peanut.rows);

  // 6. Non-veg dish at an open restaurant (for diet trap test)
  const nonveg = await pool.query(`
    select r.id as restaurant_id, d.id as dish_id, d.name, d.veg_type
    from restaurants r
    join dishes d on d.restaurant_id = r.id
    where r.is_open = true and d.veg_type = 'nonveg'
    limit 5
  `);
  console.log('\n=== NONVEG DISHES AT OPEN RESTAURANTS ===');
  console.table(nonveg.rows);

  // 7. Veg but NOT Jain-friendly at an open restaurant (for Jain trap test)
  const nonJain = await pool.query(`
    select r.id as restaurant_id, d.id as dish_id, d.name, d.veg_type, d.jain_friendly
    from restaurants r
    join dishes d on d.restaurant_id = r.id
    where r.is_open = true and d.veg_type = 'veg' and d.jain_friendly = false
    limit 5
  `);
  console.log('\n=== VEG BUT NOT JAIN-FRIENDLY AT OPEN RESTAURANTS ===');
  console.table(nonJain.rows);

  // 8. High-price dish at open restaurant (for >2000 budget trap)
  const highPrice = await pool.query(`
    select r.id as restaurant_id, d.id as dish_id, d.name, d.price, d.veg_type
    from restaurants r
    join dishes d on d.restaurant_id = r.id
    where r.is_open = true
    order by d.price desc
    limit 5
  `);
  console.log('\n=== HIGHEST PRICE DISHES AT OPEN RESTAURANTS ===');
  console.table(highPrice.rows);

  // 9. Print first 3 lines of restaurants.csv raw
  console.log('\n=== restaurants.csv FIRST 3 LINES ===');
  const csvHead = fs.readFileSync('data/restaurants.csv', 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).slice(0, 3).join('\n');
  console.log(csvHead);
} catch (err) {
  console.error('\nDB QUERY ERROR:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}