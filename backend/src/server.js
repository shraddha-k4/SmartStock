import bcrypt from 'bcryptjs';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { Account } from './models/Account.js';
import { logger } from './utils/logger.js';

async function ensureAdminAccount() {
  if (!env.adminPassword) {
    logger.warn('ADMIN_PASSWORD not set in .env; skipping automatic admin bootstrap');
    return;
  }
  const email = env.adminEmail.toLowerCase();
  const existing = await Account.findOne({ role: 'admin', email });
  if (!existing) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 12);
    await Account.create({
      role: 'admin',
      name: env.adminName,
      email,
      passwordHash,
      isActive: true,
      isSuspended: false,
    });
    logger.info(`Bootstrapped initial admin account for ${email}`);
  } else {
    logger.info(`Admin account ready for ${email}`);
  }
}

async function start() {
  try {
    await connectDatabase();
    await ensureAdminAccount();
    const app = createApp();
    app.listen(env.port, () => {
      logger.info(`SmartStock API listening on port ${env.port}`, { env: env.nodeEnv });
    });
  } catch (err) {
    logger.error('Failed to start server', { message: err.message });
    process.exit(1);
  }
}

start();
