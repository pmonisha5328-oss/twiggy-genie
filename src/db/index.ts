import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import * as schema from './schema';

function normalizeDatabaseUrl(raw: string | undefined): string {
  let url = (raw || '').trim();
  if ((url.startsWith('"') && url.endsWith('"')) || (url.startsWith("'") && url.endsWith("'"))) {
    url = url.slice(1, -1).trim();
  }
  url = url.replace(/([?&])channel_binding=[^&]+(&?)/, (_m, p1, p2) => (p2 ? p1 : ''));
  url = url.replace(/[?&]+$/, '');
  return url;
}

const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL);

if (!connectionString) {
  console.error('[db] DATABASE_URL is missing or empty');
}

const sql = neon(connectionString);
export const db = drizzle(sql, { schema });