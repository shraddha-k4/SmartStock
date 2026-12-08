import mongoose from 'mongoose';
import { Account } from '../models/Account.js';
import { Shop } from '../models/Shop.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { env } from '../config/env.js';

// export function setAuthCookies(res, { accessToken, refreshToken }) {
//   const baseCookie = {
//     httpOnly: true,
//     sameSite: env.isProduction ? 'strict' : 'lax',
//     secure: env.isProduction,
//     path: '/',
//   };
//   res.cookie('access_token', accessToken, { ...baseCookie, maxAge: 2 * 60 * 60 * 1000 });
//   res.cookie('refresh_token', refreshToken, { ...baseCookie, maxAge: 7 * 24 * 60 * 60 * 1000 });
// }

// export function clearAuthCookies(res) {
//   const baseCookie = {
//     httpOnly: true,
//     sameSite: env.isProduction ? 'strict' : 'lax',
//     secure: env.isProduction,
//     path: '/',
//   };
//   res.clearCookie('access_token', baseCookie);
//   res.clearCookie('refresh_token', baseCookie);
// }
export function setAuthCookies(res, { accessToken, refreshToken }) {
  const baseCookie = {
    httpOnly: true,
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
    path: '/',
  };

  res.cookie('access_token', accessToken, {
    ...baseCookie,
    maxAge: 2 * 60 * 60 * 1000,
  });

  res.cookie('refresh_token', refreshToken, {
    ...baseCookie,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res) {
  const baseCookie = {
    httpOnly: true,
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
    path: '/',
  };

  res.clearCookie('access_token', baseCookie);
  res.clearCookie('refresh_token', baseCookie);
}


/**
 * Verifies HttpOnly access_token cookie, validates tokenVersion, and attaches req.user.
 */
export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.access_token;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = verifyAccessToken(token);
    const account = await Account.findById(decoded.sub);
    if (!account) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }
    if (!account.isActive || account.isSuspended) {
      return res.status(403).json({
        error: account.suspensionReason
          ? `Account suspended: ${account.suspensionReason}`
          : 'Your account access has been suspended by the administrator.',
      });
    }
    if (account.tokenVersion !== decoded.tv) {
      return res.status(401).json({ error: 'Session revoked. Please log in again.' });
    }

    // If manager, verify their owner account is also active and not suspended
    if (account.role === 'manager' && account.ownerId) {
      const owner = await Account.findById(account.ownerId);
      if (!owner || !owner.isActive || owner.isSuspended) {
        return res.status(403).json({ error: 'Business owner account is currently suspended.' });
      }
      req.ownerAccount = owner;
    }

    req.user = account;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication session' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
    }
    return next();
  };
}

/**
 * Strict BOLA / IDOR guard ensuring User owns the shop or Manager is assigned to that exact shop.
 */
export async function verifyShopAccess(req, res, next) {
  try {
    const shopId = req.params.shopId || req.body?.shopId || req.query?.shopId;
    if (!shopId || !mongoose.Types.ObjectId.isValid(shopId)) {
      return res.status(400).json({ error: 'Valid shopId is required' });
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ error: 'Shop not found' });
    }

    if (req.user.role === 'user') {
      if (String(shop.ownerId) !== String(req.user._id)) {
        return res.status(403).json({ error: 'Access denied: you do not own this shop' });
      }
    } else if (req.user.role === 'manager') {
      if (String(req.user.shopId) !== String(shop._id) || String(req.user.ownerId) !== String(shop.ownerId)) {
        return res.status(403).json({ error: 'Access denied: manager is restricted to their assigned shop' });
      }
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    req.shop = shop;
    return next();
  } catch (err) {
    return next(err);
  }
}
