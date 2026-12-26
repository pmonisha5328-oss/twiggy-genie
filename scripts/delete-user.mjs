import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const email = process.argv[2];
const phone = process.argv[3];

if (!email && !phone) {
  console.error('Usage: node scripts/delete-user.mjs <email> [phone]');
  process.exit(1);
}

const res = await pool.query(
  'delete from users where email = $1 or phone = $2 returning id, email, phone, name',
  [email || '', phone || '']
);
console.log('Deleted users:', res.rows);
await pool.end();