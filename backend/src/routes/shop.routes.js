import express from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Account } from '../models/Account.js';
import { Shop } from '../models/Shop.js';
import { Product } from '../models/Product.js';
import { Worker } from '../models/Worker.js';
import {
  onboardingSchema,
  createShopSchema,
  updateShopConfigSchema,
  createManagerSchema,
  updateManagerSchema,
} from '../validation/schemas.js';
import { requireAuth, requireRole, verifyShopAccess } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

router.post('/onboarding', requireRole('user'), async (req, res, next) => {
  try {
    const parsed = onboardingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid onboarding data' });
    }

    const { shopCount, shopStructure, shops } = parsed.data;
    const createdShops = [];
    const createdManagers = [];

    // Check for duplicate manager loginIds before creating
    const requestedLoginIds = shops
      .map((s) => s.manager?.loginId?.toLowerCase())
      .filter(Boolean);
    if (new Set(requestedLoginIds).size !== requestedLoginIds.length) {
      return res.status(400).json({ error: 'Each shop manager must have a unique login ID' });
    }

    if (requestedLoginIds.length > 0) {
      const existingManagers = await Account.find({ loginId: { $in: requestedLoginIds } }).select('loginId');
      if (existingManagers.length > 0) {
        return res.status(409).json({
          error: `Manager login ID "${existingManagers[0].loginId}" is already taken`,
        });
      }
    }

    for (const entry of shops) {
      const shop = await Shop.create({
        ownerId: req.user._id,
        name: entry.name,
        shopType: entry.shopType,
        address: entry.address,
        phone: entry.phone,
        fieldConfig: entry.fieldConfig || {},
        managerVisibleFields: entry.managerVisibleFields || {
          productName: true,
          sellingPrice: true,
          buyingPrice: false,
          expiryDate: Boolean(entry.fieldConfig?.expiryDate),
          manufacturingDate: Boolean(entry.fieldConfig?.manufacturingDate),
          size: Boolean(entry.fieldConfig?.size),
          color: Boolean(entry.fieldConfig?.color),
          brandName: Boolean(entry.fieldConfig?.brandName),
        },
        customFields: entry.customFields || [],
      });
      createdShops.push(shop);

      if (entry.manager) {
        const passwordHash = await bcrypt.hash(entry.manager.password, 12);
        const manager = await Account.create({
          role: 'manager',
          name: entry.manager.name,
          loginId: entry.manager.loginId.toLowerCase(),
          passwordHash,
          ownerId: req.user._id,
          shopId: shop._id,
          monthlyFee: entry.manager.monthlyFee || 0,
          isActive: true,
        });
        createdManagers.push(manager.toSafeJSON());
      }
    }

    req.user.onboardingCompleted = true;
    req.user.shopCount = shopCount;
    req.user.shopStructure = shopStructure;
    await req.user.save();

    res.status(201).json({
      message: `${createdShops.length} shop(s) configured successfully.`,
      user: req.user.toSafeJSON(),
      shops: createdShops,
      managers: createdManagers,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    if (req.user.role === 'manager') {
      const shop = await Shop.findById(req.user.shopId);
      return res.json({ shops: shop ? [shop] : [] });
    }
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Only business owners or managers can list shops here' });
    }

    const shops = await Shop.find({ ownerId: req.user._id }).sort({ createdAt: 1 });
    const shopIds = shops.map((s) => s._id);

    const [managers, productCounts, workerCounts] = await Promise.all([
      Account.find({ role: 'manager', ownerId: req.user._id }),
      Product.aggregate([
        { $match: { shopId: { $in: shopIds } } },
        { $group: { _id: '$shopId', count: { $sum: 1 }, totalUnits: { $sum: '$quantity' } } },
      ]),
      Worker.aggregate([
        { $match: { shopId: { $in: shopIds }, isActive: true } },
        { $group: { _id: '$shopId', count: { $sum: 1 } } },
      ]),
    ]);

    const pMap = new Map(productCounts.map((p) => [String(p._id), p]));
    const wMap = new Map(workerCounts.map((w) => [String(w._id), w.count]));

    const enriched = shops.map((s) => {
      const sid = String(s._id);
      const shopManagers = managers.filter((m) => String(m.shopId) === sid).map((m) => m.toSafeJSON());
      return {
        ...s.toObject(),
        managers: shopManagers,
        productCount: pMap.get(sid)?.count || 0,
        totalUnits: pMap.get(sid)?.totalUnits || 0,
        workerCount: wMap.get(sid) || 0,
      };
    });

    res.json({ shops: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('user'), async (req, res, next) => {
  try {
    const parsed = createShopSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid shop data' });
    }

    const data = parsed.data;
    if (data.manager) {
      const exists = await Account.findOne({ loginId: data.manager.loginId.toLowerCase() });
      if (exists) {
        return res.status(409).json({ error: `Manager login ID "${data.manager.loginId}" already exists` });
      }
    }

    const shop = await Shop.create({
      ownerId: req.user._id,
      name: data.name,
      shopType: data.shopType,
      address: data.address,
      phone: data.phone,
      fieldConfig: data.fieldConfig || {},
      managerVisibleFields: data.managerVisibleFields || {
        productName: true,
        sellingPrice: true,
        buyingPrice: false,
        expiryDate: Boolean(data.fieldConfig?.expiryDate),
        manufacturingDate: Boolean(data.fieldConfig?.manufacturingDate),
        size: Boolean(data.fieldConfig?.size),
        color: Boolean(data.fieldConfig?.color),
        brandName: Boolean(data.fieldConfig?.brandName),
      },
      customFields: data.customFields || [],
    });

    let manager = null;
    if (data.manager) {
      const passwordHash = await bcrypt.hash(data.manager.password, 12);
      const doc = await Account.create({
        role: 'manager',
        name: data.manager.name,
        loginId: data.manager.loginId.toLowerCase(),
        passwordHash,
        ownerId: req.user._id,
        shopId: shop._id,
        monthlyFee: data.manager.monthlyFee || 0,
      });
      manager = doc.toSafeJSON();
    }

    const totalShops = await Shop.countDocuments({ ownerId: req.user._id });
    req.user.shopCount = totalShops;
    req.user.onboardingCompleted = true;
    await req.user.save();

    res.status(201).json({
      message: 'Subshop created successfully.',
      shop,
      manager,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:shopId', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    const parsed = updateShopConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload' });
    }

    const updates = parsed.data;
    if (updates.name !== undefined) req.shop.name = updates.name;
    if (updates.shopType !== undefined) req.shop.shopType = updates.shopType;
    if (updates.address !== undefined) req.shop.address = updates.address;
    if (updates.phone !== undefined) req.shop.phone = updates.phone;
    if (updates.fieldConfig) {
      req.shop.fieldConfig = { ...req.shop.fieldConfig.toObject(), ...updates.fieldConfig };
    }
    if (updates.managerVisibleFields) {
      req.shop.managerVisibleFields = {
        ...req.shop.managerVisibleFields.toObject(),
        ...updates.managerVisibleFields,
      };
    }
    if (updates.customFields) {
      req.shop.customFields = updates.customFields;
    }

    await req.shop.save();
    res.json({ message: 'Shop configuration updated.', shop: req.shop });
  } catch (err) {
    next(err);
  }
});

router.get('/:shopId/managers', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    const managers = await Account.find({
      role: 'manager',
      ownerId: req.user._id,
      shopId: req.shop._id,
    }).sort({ createdAt: -1 });
    res.json({ managers: managers.map((m) => m.toSafeJSON()) });
  } catch (err) {
    next(err);
  }
});

router.post('/:shopId/managers', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    const parsed = createManagerSchema.safeParse({ ...req.body, shopId: req.params.shopId });
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid manager details' });
    }

    const { name, loginId, password, monthlyFee } = parsed.data;
    const normalizedId = loginId.toLowerCase();

    const existing = await Account.findOne({ loginId: normalizedId });
    if (existing) {
      return res.status(409).json({ error: `Manager login ID "${normalizedId}" is already in use` });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const manager = await Account.create({
      role: 'manager',
      name,
      loginId: normalizedId,
      passwordHash,
      ownerId: req.user._id,
      shopId: req.shop._id,
      monthlyFee,
      isActive: true,
    });

    res.status(201).json({
      message: 'Subshop manager credentials created successfully.',
      manager: manager.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:shopId/managers/:managerId', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.managerId)) {
      return res.status(400).json({ error: 'Invalid manager ID' });
    }

    const parsed = updateManagerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid manager update' });
    }

    const manager = await Account.findOne({
      _id: req.params.managerId,
      role: 'manager',
      ownerId: req.user._id,
      shopId: req.shop._id,
    });
    if (!manager) {
      return res.status(404).json({ error: 'Manager not found for this shop' });
    }

    if (parsed.data.name !== undefined) manager.name = parsed.data.name;
    if (parsed.data.monthlyFee !== undefined) manager.monthlyFee = parsed.data.monthlyFee;
    if (parsed.data.isActive !== undefined) {
      manager.isActive = parsed.data.isActive;
      if (!parsed.data.isActive) manager.tokenVersion += 1;
    }
    if (parsed.data.password) {
      manager.passwordHash = await bcrypt.hash(parsed.data.password, 12);
      manager.tokenVersion += 1;
    }

    await manager.save();
    res.json({ message: 'Manager updated successfully.', manager: manager.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

export default router;
