import express from 'express';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { Account } from '../models/Account.js';
import { Shop } from '../models/Shop.js';
import { SystemLog } from '../models/SystemLog.js';
import {
  signupSchema,
  loginSchema,
  mfaVerifySchema,
} from '../validation/schemas.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  signMfaPendingToken,
  verifyMfaPendingToken,
} from '../utils/jwt.js';
import {
  generateTotpSecret,
  buildOtpAuthUri,
  verifyTotpCode,
  encryptSecret,
  decryptSecret,
} from '../utils/crypto.js';
import {
  requireAuth,
  setAuthCookies,
  clearAuthCookies,
} from '../middleware/auth.js';
import { authLimiter, issueCsrfCookie } from '../middleware/security.js';
import { env } from '../config/env.js';

const router = express.Router();

router.get('/csrf', (req, res) => {
  const token = issueCsrfCookie(res);
  res.json({ csrfToken: token });
});

router.post('/signup', authLimiter, async (req, res, next) => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input' });
    }

    const { name, email, phone, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await Account.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await Account.create({
      role: 'user',
      name,
      email: normalizedEmail,
      phone,
      passwordHash,
      onboardingCompleted: false,
      subscription: {
        status: 'pending',
        plan: 'starter',
        amount: 999,
        currency: 'INR',
      },
    });

    const accessToken = signAccessToken({ id: user._id, role: user.role, tokenVersion: user.tokenVersion });
    const refreshToken = signRefreshToken(user._id, user.tokenVersion);
    setAuthCookies(res, { accessToken, refreshToken });
    issueCsrfCookie(res);

    return res.status(201).json({
      message: 'Account created successfully. Please complete your shop setup.',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials' });
    }

    const { role, identifier, password, totpCode } = parsed.data;
    const normalized = identifier.toLowerCase();

    const query = role === 'manager'
      ? { role: 'manager', loginId: normalized }
      : { role, email: normalized };

    const account = await Account.findOne(query).select('+passwordHash +mfa.encryptedSecret');
    if (!account) {
      return res.status(401).json({ error: 'Invalid credentials for selected role' });
    }

    const passwordValid = await bcrypt.compare(password, account.passwordHash);
    if (!passwordValid) {
      if (!env.isTest) {
        await SystemLog.create({
          level: 'security',
          category: 'auth',
          message: `Failed login attempt for ${role} (${normalized})`,
          path: req.originalUrl,
          method: req.method,
          statusCode: 401,
        }).catch(() => {});
      }
      return res.status(401).json({ error: 'Invalid credentials for selected role' });
    }

    if (!account.isActive || account.isSuspended) {
      return res.status(403).json({
        error: account.suspensionReason
          ? `Account suspended: ${account.suspensionReason}`
          : 'Your account has been suspended by the administrator.',
      });
    }

    if (account.role === 'manager' && account.ownerId) {
      const owner = await Account.findById(account.ownerId);
      if (!owner || !owner.isActive || owner.isSuspended) {
        return res.status(403).json({ error: 'Business owner account is currently suspended.' });
      }
    }

    // Multi-Factor Authentication check when enabled
    if (account.mfa?.enabled && account.mfa?.encryptedSecret) {
      if (!totpCode) {
        const mfaToken = signMfaPendingToken(account._id, account.role);
        return res.status(200).json({
          mfaRequired: true,
          mfaToken,
          message: 'Enter your 6-digit authenticator verification code.',
        });
      }
      const secret = decryptSecret(account.mfa.encryptedSecret);
      if (!verifyTotpCode(secret, totpCode)) {
        return res.status(401).json({ error: 'Invalid MFA verification code' });
      }
    }

    account.lastLoginAt = new Date();
    await account.save();

    const accessToken = signAccessToken({
      id: account._id,
      role: account.role,
      tokenVersion: account.tokenVersion,
      shopId: account.shopId,
      ownerId: account.ownerId,
    });
    const refreshToken = signRefreshToken(account._id, account.tokenVersion);
    setAuthCookies(res, { accessToken, refreshToken });
    issueCsrfCookie(res);

    let assignedShop = null;
    if (account.role === 'manager' && account.shopId) {
      assignedShop = await Shop.findById(account.shopId);
    }

    return res.json({
      message: 'Signed in successfully',
      user: account.toSafeJSON(),
      assignedShop,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/mfa/verify-login', authLimiter, async (req, res, next) => {
  try {
    const parsed = mfaVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid MFA token and 6-digit code are required' });
    }
    const decoded = verifyMfaPendingToken(parsed.data.mfaToken);
    const account = await Account.findById(decoded.sub).select('+mfa.encryptedSecret');
    if (!account || !account.mfa?.enabled || !account.mfa?.encryptedSecret) {
      return res.status(401).json({ error: 'MFA session invalid' });
    }
    const secret = decryptSecret(account.mfa.encryptedSecret);
    if (!verifyTotpCode(secret, parsed.data.totpCode)) {
      return res.status(401).json({ error: 'Invalid 6-digit authenticator code' });
    }

    account.lastLoginAt = new Date();
    await account.save();

    const accessToken = signAccessToken({
      id: account._id,
      role: account.role,
      tokenVersion: account.tokenVersion,
      shopId: account.shopId,
      ownerId: account.ownerId,
    });
    const refreshToken = signRefreshToken(account._id, account.tokenVersion);
    setAuthCookies(res, { accessToken, refreshToken });
    issueCsrfCookie(res);

    return res.json({
      message: 'MFA verified successfully',
      user: account.toSafeJSON(),
    });
  } catch {
    return res.status(401).json({ error: 'Expired or invalid MFA verification session' });
  }
});

router.post('/mfa/setup', requireAuth, async (req, res, next) => {
  try {
    const secret = generateTotpSecret();
    const label = req.user.email || req.user.loginId || req.user.name;
    const otpAuthUri = buildOtpAuthUri({ label, secret });
    const qrDataUrl = await QRCode.toDataURL(otpAuthUri);
    const encryptedPending = encryptSecret(secret);

    // Store encrypted secret but keep mfa.enabled false until user confirms with valid TOTP code
    await Account.findByIdAndUpdate(req.user._id, {
      'mfa.encryptedSecret': encryptedPending,
    });

    return res.json({
      qrDataUrl,
      manualSecret: secret,
      message: 'Scan the QR code in Google Authenticator / Authy and confirm with a 6-digit code.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/mfa/confirm', requireAuth, async (req, res, next) => {
  try {
    const code = String(req.body?.totpCode || '').trim();
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'A valid 6-digit code is required' });
    }

    const account = await Account.findById(req.user._id).select('+mfa.encryptedSecret');
    if (!account?.mfa?.encryptedSecret) {
      return res.status(400).json({ error: 'Please initiate MFA setup first' });
    }

    const secret = decryptSecret(account.mfa.encryptedSecret);
    if (!verifyTotpCode(secret, code)) {
      return res.status(400).json({ error: 'Incorrect verification code. Please try again.' });
    }

    account.mfa.enabled = true;
    await account.save();

    return res.json({
      message: 'Multi-factor authentication (2FA) enabled successfully.',
      user: account.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/mfa/disable', requireAuth, async (req, res, next) => {
  try {
    const { password, totpCode } = req.body || {};
    const account = await Account.findById(req.user._id).select('+passwordHash +mfa.encryptedSecret');
    if (!account) return res.status(404).json({ error: 'Account not found' });

    const validPass = await bcrypt.compare(String(password || ''), account.passwordHash);
    if (!validPass) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    if (account.mfa?.enabled && account.mfa?.encryptedSecret) {
      const secret = decryptSecret(account.mfa.encryptedSecret);
      if (!verifyTotpCode(secret, totpCode)) {
        return res.status(401).json({ error: 'Valid 6-digit MFA code required to disable 2FA' });
      }
    }

    account.mfa.enabled = false;
    account.mfa.encryptedSecret = undefined;
    await account.save();

    return res.json({ message: 'Multi-factor authentication disabled.', user: account.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.refresh_token;
    if (!token) return res.status(401).json({ error: 'Refresh token missing' });

    const decoded = verifyRefreshToken(token);
    const account = await Account.findById(decoded.sub);
    if (!account || account.tokenVersion !== decoded.tv || !account.isActive || account.isSuspended) {
      clearAuthCookies(res);
      return res.status(401).json({ error: 'Session expired or revoked' });
    }

    const accessToken = signAccessToken({
      id: account._id,
      role: account.role,
      tokenVersion: account.tokenVersion,
      shopId: account.shopId,
      ownerId: account.ownerId,
    });
    const refreshToken = signRefreshToken(account._id, account.tokenVersion);
    setAuthCookies(res, { accessToken, refreshToken });
    return res.json({ message: 'Session refreshed', user: account.toSafeJSON() });
  } catch {
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Invalid refresh token' });
  }
});

router.post('/logout', async (req, res) => {
  if (req.cookies?.access_token && req.body?.everywhere) {
    // Best-effort tokenVersion bump handled if authenticated
    try {
      const { verifyAccessToken } = await import('../utils/jwt.js');
      const dec = verifyAccessToken(req.cookies.access_token);
      await Account.findByIdAndUpdate(dec.sub, { $inc: { tokenVersion: 1 } });
    } catch {
      // ignore
    }
  }
  clearAuthCookies(res);
  return res.json({ message: 'Logged out safely' });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    let assignedShop = null;
    if (req.user.role === 'manager' && req.user.shopId) {
      assignedShop = await Shop.findById(req.user.shopId);
    }
    res.json({
      user: req.user.toSafeJSON(),
      assignedShop,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters' });
    }

    const account = await Account.findById(req.user._id).select('+passwordHash');
    const valid = await bcrypt.compare(String(currentPassword || ''), account.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    account.passwordHash = await bcrypt.hash(String(newPassword), 12);
    account.tokenVersion += 1;
    await account.save();

    const accessToken = signAccessToken({
      id: account._id,
      role: account.role,
      tokenVersion: account.tokenVersion,
      shopId: account.shopId,
      ownerId: account.ownerId,
    });
    const refreshToken = signRefreshToken(account._id, account.tokenVersion);
    setAuthCookies(res, { accessToken, refreshToken });

    return res.json({ message: 'Password updated and all old sessions revoked.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
