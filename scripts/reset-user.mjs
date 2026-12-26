import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { Pool } from 'pg';
import crypto from 'crypto';

function hashPassword(pw) {
  return crypto.createHash('sha256').update(pw + 'twiggy-salt').digest('hex');
}

const email = process.argv[2];
const phone = process.argv[3];
const newPassword = process.argv[4];

if (!email && !phone) {
  console.error('Usage: node scripts/reset-user.mjs <email> <phone> [newPassword]');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

if (newPassword) {
  const h = hashPassword(newPassword);
  const res = await pool.query(
    `update users set password_hash = $1 where email = $2 or phone = $3 returning id, email, phone, name`,
    [h, email || '', phone || '']
  );
  console.log('Password updated for:', res.rows);
  console.log(`Now log in with: ${email || phone} / ${newPassword}`);
} else {
  const res = await pool.query(
    `delete from users where email = $2 or phone = $3 returning id, email, phone, name`,
    ['', email || '', phone || '']
  );
  console.log('Deleted users:', res.rows);
  console.log('You can now Sign up fresh.');
}

await pool.end();