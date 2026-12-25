import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { db, pool } from '../src/db/index';
import { restaurants, dishes } from '../src/db/schema';

function parseBool(s: string) {
  return (s ?? '').trim().toLowerCase() === 'true';
}

/** Proper CSV line parser: handles quoted fields and "" escapes. */
function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
  }
  out.push(cur);
  return out.map(s => s.trim());
}

function parseCSV(file: string): Record<string, string>[] {
  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  // Handle quoted fields that might span newlines
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"') {
      if (inQuotes && raw[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && raw[i + 1] === '\n') i++;
      if (current.trim()) lines.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) lines.push(current);

  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map(line => {
    const cells = parseCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = (cells[i] ?? '').trim();
    });
    return row;
  });
}

async function main() {
  const dataDir = path.join(process.cwd(), 'data');

  // ---------- Restaurants ----------
  const rRows = parseCSV(path.join(dataDir, 'restaurants.csv'));
  console.log('Restaurants:', rRows.length);
  console.log('Restaurant columns:', Object.keys(rRows[0] || {}).join(', '));

  const rData = rRows.map(r => ({
    id: r.id,
    name: r.name,
    city: r.city ?? '',
    cuisine: r.cuisine ?? '',
    rating: parseFloat(r.rating || '0') || 0,
    isOpen: parseBool(r.is_open ?? 'true'),
    description: r.description ?? '',
    lat: r.lat ? parseFloat(r.lat) : null,
    lng: r.lng ? parseFloat(r.lng) : null,
  }));

  console.log('Sample parsed restaurant R001:', rData.find(x => x.id === 'R001'));

  // Upsert so re-running fixes existing rows
  for (const r of rData) {
    await db
      .insert(restaurants)
      .values(r)
      .onConflictDoUpdate({
        target: restaurants.id,
        set: {
          name: r.name,
          city: r.city,
          cuisine: r.cuisine,
          rating: r.rating,
          isOpen: r.isOpen,
          description: r.description,
          lat: r.lat,
          lng: r.lng,
        },
      });
  }
  console.log('Restaurants upserted.');

  // ---------- Dishes ----------
  const dRows = parseCSV(path.join(dataDir, 'dishes.csv'));
  console.log('Dishes:', dRows.length);

  const dData = dRows.map(d => ({
    id: d.id,
    restaurantId: d.restaurant_id,
    name: d.name,
    vegType: d.veg_type,
    jainFriendly: parseBool(d.jain_friendly),
    spiceLevel: parseInt(d.spice_level, 10) || 0,
    allergens: d.allergens ?? '',
    price: parseInt(d.price, 10) || 0,
    prepMinutes: parseInt(d.prep_minutes, 10) || 15,
    rating: parseFloat(d.rating || '0') || 0,
  }));

  console.log('Sample parsed dish D0001:', dData.find(x => x.id === 'D0001'));

  // Upsert dishes in chunks
  for (let i = 0; i < dData.length; i += 300) {
    const chunk = dData.slice(i, i + 300);
    for (const d of chunk) {
      await db
        .insert(dishes)
        .values(d)
        .onConflictDoUpdate({
          target: dishes.id,
          set: {
            restaurantId: d.restaurantId,
            name: d.name,
            vegType: d.vegType,
            jainFriendly: d.jainFriendly,
            spiceLevel: d.spiceLevel,
            allergens: d.allergens,
            price: d.price,
            prepMinutes: d.prepMinutes,
            rating: d.rating,
          },
        });
    }
  }
  console.log('Dishes upserted.');

  console.log('Seed complete.');
  await pool.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});