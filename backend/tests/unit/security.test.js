import { describe, it, expect } from 'vitest';
import {
  encryptSecret,
  decryptSecret,
  generateTotpSecret,
  generateTotpCode,
  verifyTotpCode,
  signWebhookPayload,
  verifyWebhookSignature,
  isSafeExternalUrl,
} from '../../src/utils/crypto.js';
import { sanitizeInput, validateImageUpload } from '../../src/utils/sanitize.js';
import { signAccessToken, verifyAccessToken } from '../../src/utils/jwt.js';
import { redactSensitive } from '../../src/utils/logger.js';

describe('Security & Cryptography Unit Tests', () => {
  it('encrypts and decrypts MFA secrets with AES-256-GCM', () => {
    const secret = generateTotpSecret();
    const encrypted = encryptSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(encrypted.split(':')).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(secret);
  });

  it('generates and verifies RFC 6238 TOTP codes', () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const code = generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, code, now + 29_000)).toBe(true);
    expect(verifyTotpCode(secret, '000000', now + 120_000)).toBe(false);
  });

  it('verifies HMAC-SHA256 webhook signatures securely', () => {
    const body = JSON.stringify({ event: 'payment.succeeded', userId: 'u1', amount: 999 });
    const sig = signWebhookPayload(body);
    expect(verifyWebhookSignature(body, `sha256=${sig}`)).toBe(true);
    expect(verifyWebhookSignature(body, 'sha256=' + '0'.repeat(64))).toBe(false);
    expect(verifyWebhookSignature('tampered', `sha256=${sig}`)).toBe(false);
  });

  it('blocks SSRF against localhost, metadata IPs, and private subnets', () => {
    expect(isSafeExternalUrl('https://api.stripe.com/v1/hooks')).toBe(true);
    expect(isSafeExternalUrl('http://localhost:5000/admin')).toBe(false);
    expect(isSafeExternalUrl('http://127.0.0.1:27017')).toBe(false);
    expect(isSafeExternalUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(isSafeExternalUrl('http://10.0.0.5/internal')).toBe(false);
    expect(isSafeExternalUrl('http://192.168.1.1/')).toBe(false);
    expect(isSafeExternalUrl('file:///etc/passwd')).toBe(false);
  });

  it('strips NoSQL operators and XSS payloads during sanitization', () => {
    const dirty = {
      email: 'owner@test.com',
      $gt: '',
      'nested.dot': 'bad',
      bio: '<script>alert(1)</script>Hello javascript:evil() onclick=hack()',
    };
    const clean = sanitizeInput(dirty);
    expect(clean.$gt).toBeUndefined();
    expect(clean['nested.dot']).toBeUndefined();
    expect(clean.bio).not.toContain('<script>');
    expect(clean.bio.toLowerCase()).not.toContain('javascript:');
    expect(clean.bio.toLowerCase()).not.toContain('onclick=');
  });

  it('validates uploaded image magic bytes and rejects disguised scripts', () => {
    const validPng = {
      mimetype: 'image/png',
      size: 16,
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    };
    expect(validateImageUpload(validPng).valid).toBe(true);

    const fakePng = {
      mimetype: 'image/png',
      size: 20,
      buffer: Buffer.from('<svg onload=alert(1)>'),
    };
    expect(validateImageUpload(fakePng).valid).toBe(false);
  });

  it('signs and verifies RS256 asymmetric RSA JWTs', () => {
    const token = signAccessToken({ id: '507f1f77bcf86cd799439011', role: 'user', tokenVersion: 1 });
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe('507f1f77bcf86cd799439011');
    expect(decoded.role).toBe('user');
    expect(decoded.tv).toBe(1);
  });

  it('redacts sensitive secrets from log metadata', () => {
    const redacted = redactSensitive({
      email: 'a@b.com',
      password: 'SecretPassword123!',
      mfaSecret: 'ABC123',
      nested: { token: 'jwt-value', safe: 'ok' },
    });
    expect(redacted.email).toBe('a@b.com');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.mfaSecret).toBe('[REDACTED]');
    expect(redacted.nested.token).toBe('[REDACTED]');
    expect(redacted.nested.safe).toBe('ok');
  });
});
