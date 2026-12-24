import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { db, pool } from '../src/db/index';
import { restaurants, dishes } from '../src/db/schema';

function parseBool(s: string) {
  return (s ?? '').trim().toLowerCase() === 'true';
}

function pick(row: Record<string, string>, ...keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== '') return row[k];
  }
  return '';
}

function parseCSV(file: string): Record<string, string>[] {
  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim();
  const lines = raw.split(/\r?\n/);
  const headers = lines[0].split(',').map(h => h.trim());
  return lines.slice(1).map(line => {
    const cells = line.split(',');
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = (cells[i] ?? '').trim(); });
    return row;
  });
}

async function main() {
  const dataDir = path.join(process.cwd(), 'data');

  const rRows = parseCSV(path.join(dataDir, 'restaurants.csv'));
  console.log('Restaurants:', rRows.length);
  console.log('Restaurant columns:', Object.keys(rRows[0] || {}).join(', '));

  const rData = rRows.map(r => ({
    id: pick(r, 'id'),
    name: pick(r, 'name'),
    city: pick(r, 'city', 'location'),
    cuisine: pick(r, 'cuisine', 'cuisines', 'category'),
    rating: parseFloat(pick(r, 'rating', 'avg_rating') || '0') || 0,
    isOpen: parseBool(pick(r, 'is_open', 'isOpen', 'open') || 'true'),
    description: pick(r, 'description', 'desc'),
    lat: parseFloat(pick(r, 'lat', 'latitude')) || null,
    lng: parseFloat(pick(r, 'lng', 'lon', 'longitude')) || null,
  }));
  await db.insert(restaurants).values(rData).onConflictDoNothing();

  const dRows = parseCSV(path.join(dataDir, 'dishes.csv'));
  console.log('Dishes:', dRows.length);

  const dData = dRows.map(d => ({
    id: d.id,
    restaurantId: d.restaurant_id,
    name: d.name,
    vegType: d.veg_type,
    jainFriendly: parseBool(d.jain_friendly),
    spiceLevel: parseInt(d.spice_level, 10),
    allergens: d.allergens ?? '',
    price: parseInt(d.price, 10),
    prepMinutes: parseInt(d.prep_minutes, 10),
    rating: parseFloat(d.rating),
  }));

  for (let i = 0; i < dData.length; i += 500) {
    await db.insert(dishes).values(dData.slice(i, i + 500)).onConflictDoNothing();
  }

  console.log('Seed complete.');
  await pool.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});