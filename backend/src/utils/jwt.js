import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Signs an access JWT using RS256 (asymmetric RSA-2048).
 */
export function signAccessToken(payload) {
  return jwt.sign(
    {
      sub: String(payload.id),
      role: payload.role,
      tv: payload.tokenVersion ?? 0,
      shopId: payload.shopId ? String(payload.shopId) : undefined,
      ownerId: payload.ownerId ? String(payload.ownerId) : undefined,
      type: 'access',
    },
    env.rsaPrivateKey,
    { algorithm: 'RS256', expiresIn: '2h', issuer: 'smartstock-api', audience: 'smartstock-web' }
  );
}

/**
 * Verifies an RS256 access token against the RSA public key.
 */
export function verifyAccessToken(token) {
  const decoded = jwt.verify(token, env.rsaPublicKey, {
    algorithms: ['RS256'],
    issuer: 'smartstock-api',
    audience: 'smartstock-web',
  });
  if (decoded.type !== 'access') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

/**
 * Signs a short-lived MFA challenge token (RS256) used between password check and TOTP step.
 */
export function signMfaPendingToken(accountId, role) {
  return jwt.sign(
    { sub: String(accountId), role, type: 'mfa_pending' },
    env.rsaPrivateKey,
    { algorithm: 'RS256', expiresIn: '5m', issuer: 'smartstock-api', audience: 'smartstock-mfa' }
  );
}

export function verifyMfaPendingToken(token) {
  const decoded = jwt.verify(token, env.rsaPublicKey, {
    algorithms: ['RS256'],
    issuer: 'smartstock-api',
    audience: 'smartstock-mfa',
  });
  if (decoded.type !== 'mfa_pending') {
    throw new Error('Invalid MFA token');
  }
  return decoded;
}

/**
 * Signs a refresh token using dedicated secret (HS256) for HttpOnly cookie rotation.
 */
export function signRefreshToken(accountId, tokenVersion = 0) {
  return jwt.sign(
    { sub: String(accountId), tv: tokenVersion, type: 'refresh' },
    env.jwtRefreshSecret,
    { algorithm: 'HS256', expiresIn: '7d', issuer: 'smartstock-api' }
  );
}

export function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, env.jwtRefreshSecret, {
    algorithms: ['HS256'],
    issuer: 'smartstock-api',
  });
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid refresh token');
  }
  return decoded;
}
