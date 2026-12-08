import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { Account } from '../models/Account.js';

async function seed() {
  if (!env.adminPassword) {
    console.error('Set ADMIN_PASSWORD in backend/.env before running seed.');
    process.exit(1);
  }
  await connectDatabase();
  const email = env.adminEmail.toLowerCase();
  const passwordHash = await bcrypt.hash(env.adminPassword, 12);
  await Account.findOneAndUpdate(
    { role: 'admin', email },
    { role: 'admin', name: env.adminName, email, passwordHash, isActive: true, isSuspended: false },
    { upsert: true, new: true }
  );
  console.log(`Admin account ready for ${email}`);
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
