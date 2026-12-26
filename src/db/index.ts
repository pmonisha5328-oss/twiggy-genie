import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

function normalizeDatabaseUrl(raw: string | undefined): string {
  let url = (raw || '').trim();

  // Strip surrounding quotes if pasted into Vercel dashboard with quotes
  if ((url.startsWith('"') && url.endsWith('"')) || (url.startsWith("'") && url.endsWith("'"))) {
    url = url.slice(1, -1).trim();
  }

  // Remove channel_binding=require (can fail in Vercel serverless / Neon pooler)
  url = url.replace(/([?&])channel_binding=[^&]+(&?)/, (_m, p1, p2) => (p2 ? p1 : ''));
  url = url.replace(/[?&]+$/, '');

  return url;
}

const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL);

if (!connectionString) {
  console.error('[db] DATABASE_URL is missing or empty');
}

export const pool = new Pool({
  connectionString: connectionString || undefined,
  max: process.env.VERCEL ? 1 : 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', err => {
  console.error('[db] pool error:', err?.message || err);
});

export const db = drizzle(pool, { schema });