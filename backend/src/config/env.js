import dotenv from 'dotenv';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env explicitly regardless of current working directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
const isProduction = process.env.NODE_ENV === 'production';

// Generate ephemeral RSA-2048 keypair if not provided in env (allows RS256 asymmetric JWT signing)
let rsaPrivateKey = process.env.RSA_PRIVATE_KEY?.replace(/\\n/g, '\n');
let rsaPublicKey = process.env.RSA_PUBLIC_KEY?.replace(/\\n/g, '\n');

if (!rsaPrivateKey || !rsaPublicKey) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  rsaPrivateKey = privateKey;
  rsaPublicKey = publicKey;
}

function requireSecret(name, fallbackForTestOnly) {
  const val = process.env[name];
  if (val && val.length >= 32) {
    return val;
  }
  if (isTest && fallbackForTestOnly) {
    return fallbackForTestOnly;
  }
  if (isProduction) {
    throw new Error(`FATAL: Missing or weak required environment variable ${name}`);
  }
  return crypto.randomBytes(32).toString('hex');
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  isTest,
  port: Number(process.env.PORT) || 5000,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart_inventory_db',
  useMemoryDbFallback: process.env.USE_MEMORY_DB_FALLBACK === 'true',
  jwtAccessSecret: requireSecret('JWT_ACCESS_SECRET', 'test_access_secret_key_at_least_32_chars_long_123456'),
  jwtRefreshSecret: requireSecret('JWT_REFRESH_SECRET', 'test_refresh_secret_key_at_least_32_chars_long_123456'),
  mfaEncryptionKey: requireSecret('MFA_ENCRYPTION_KEY', '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  paymentWebhookSecret: requireSecret('PAYMENT_WEBHOOK_SECRET', 'test_webhook_secret_key_at_least_32_chars_long_1234'),
  rsaPrivateKey,
  rsaPublicKey,
  adminName: process.env.ADMIN_NAME || 'Platform Owner',
  adminEmail: process.env.ADMIN_EMAIL || 'owner@smartstock.local',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  supportEmail: process.env.SUPPORT_EMAIL || 'support@smartstock.app',
  supportPhone: process.env.SUPPORT_PHONE || '+919876543210',
});
