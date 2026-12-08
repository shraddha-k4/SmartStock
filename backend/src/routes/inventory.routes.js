import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import QRCode from 'qrcode';
import { Product } from '../models/Product.js';
import { UsageHistory } from '../models/UsageHistory.js';
import { productSchema, stockAdjustSchema } from '../validation/schemas.js';
import { requireAuth, requireRole, verifyShopAccess } from '../middleware/auth.js';
import { getStockStatus, projectProductForManager } from '../utils/calculations.js';

const router = express.Router();

router.use(requireAuth);

function buildBarcode(shopId) {
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `SS-${String(shopId).slice(-4).toUpperCase()}-${suffix}`;
}

router.get('/shop/:shopId', verifyShopAccess, async (req, res, next) => {
  try {
    const products = await Product.find({ shopId: req.shop._id }).sort({ createdAt: -1 });
    const now = Date.now();
    const soonThreshold = now + 30 * 24 * 60 * 60 * 1000;

    let totalUnits = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let expiringSoonCount = 0;

    const lowStockAlerts = [];
    const expiringAlerts = [];

    const mapped = products.map((p) => {
      const status = getStockStatus(p.quantity, p.lowStockThreshold);
      totalUnits += p.quantity;
      if (status === 'low_stock') {
        lowStockCount += 1;
        lowStockAlerts.push({ productId: p._id, productName: p.productName, quantity: p.quantity, threshold: p.lowStockThreshold });
      } else if (status === 'out_of_stock') {
        outOfStockCount += 1;
        lowStockAlerts.push({ productId: p._id, productName: p.productName, quantity: 0, threshold: p.lowStockThreshold, outOfStock: true });
      }

      if (p.expiryDate && p.expiryDate.getTime() <= soonThreshold) {
        expiringSoonCount += 1;
        expiringAlerts.push({ productId: p._id, productName: p.productName, expiryDate: p.expiryDate });
      }

      if (req.user.role === 'manager') {
        return projectProductForManager(p, req.shop);
      }
      return {
        ...p.toObject(),
        customAttributes: p.customAttributes ? Object.fromEntries(p.customAttributes.entries()) : {},
        stockStatus: status,
      };
    });

    res.json({
      shop: req.shop,
      products: mapped,
      summary: {
        totalItems: products.length,
        totalUnits,
        availableStock: products.filter((p) => p.quantity > 0).length,
        lowStockCount,
        outOfStockCount,
        expiringSoonCount,
      },
      lowStockAlerts,
      expiringAlerts,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/shop/:shopId/scan/:code', verifyShopAccess, async (req, res, next) => {
  try {
    const code = String(req.params.code || '').trim();
    if (!code) {
      return res.status(400).json({ error: 'Barcode or QR code is required' });
    }

    const product = await Product.findOne({
      shopId: req.shop._id,
      $or: [{ barcode: code }, { qrData: code }, { sku: code }],
    });

    if (!product) {
      return res.status(404).json({ error: `No product found matching code "${code}"` });
    }

    const qrImageDataUrl = await QRCode.toDataURL(product.qrData || product.barcode);

    if (req.user.role === 'manager') {
      return res.json({ product: projectProductForManager(product, req.shop), qrImageDataUrl });
    }

    return res.json({
      product: {
        ...product.toObject(),
        customAttributes: product.customAttributes ? Object.fromEntries(product.customAttributes.entries()) : {},
        stockStatus: getStockStatus(product.quantity, product.lowStockThreshold),
      },
      qrImageDataUrl,
    });
  } catch (err) {
    next(err);
  }
});

// router.post('/shop/:shopId', requireRole('user'), verifyShopAccess, async (req, res, next) => {
//   try {
//     const parsed = productSchema.safeParse({ ...req.body, shopId: req.params.shopId });
//     if (!parsed.success) {
//       return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product data' });
//     }

//     const data = parsed.data;
//     const barcode = data.barcode || buildBarcode(req.shop._id);
//     const qrData = `SMARTSTOCK:${req.shop._id}:${barcode}`;

//     const duplicate = await Product.findOne({ shopId: req.shop._id, barcode });
//     if (duplicate) {
//       return res.status(409).json({ error: `A product with barcode "${barcode}" already exists in this shop` });
//     }

//     const product = await Product.create({
//       ownerId: req.user._id,
//       shopId: req.shop._id,
//       productName: data.productName,
//       sku: data.sku || barcode,
//       barcode,
//       qrData,
//       sellingPrice: data.sellingPrice,
//       buyingPrice: data.buyingPrice,
//       expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
//       manufacturingDate: data.manufacturingDate ? new Date(data.manufacturingDate) : undefined,
//       size: data.size,
//       color: data.color,
//       brandName: data.brandName,
//       category: data.category,
//       quantity: data.quantity,
//       lowStockThreshold: data.lowStockThreshold,
//       customAttributes: data.customAttributes || {},
//     });

//     if (data.quantity > 0) {
//       await UsageHistory.create({
//         ownerId: req.user._id,
//         shopId: req.shop._id,
//         productId: product._id,
//         productName: product.productName,
//         barcode: product.barcode,
//         action: 'add',
//         quantityDelta: data.quantity,
//         previousStock: 0,
//         newStock: data.quantity,
//         performedBy: req.user._id,
//         performedByName: req.user.name,
//         performedByRole: req.user.role,
//         reason: 'Initial inventory addition',
//       });
//     }

//     const qrImageDataUrl = await QRCode.toDataURL(qrData);

//     res.status(201).json({
//       message: 'Product added to inventory.',
//       product: {
//         ...product.toObject(),
//         customAttributes: product.customAttributes ? Object.fromEntries(product.customAttributes.entries()) : {},
//         stockStatus: getStockStatus(product.quantity, product.lowStockThreshold),
//       },
//       qrImageDataUrl,
//     });
//   } catch (err) {
//     next(err);
//   }
// });


router.post(
  '/shop/:shopId',
  requireRole('user', 'manager'),
  verifyShopAccess,
  async (req, res, next) => {
    try {
      const parsed = productSchema.safeParse({
        ...req.body,
        shopId: req.params.shopId,
      });

      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid product data',
        });
      }

      const data = parsed.data;

      // Manager's product must belong to the shop owner.
      const ownerId =
        req.user.role === 'manager'
          ? req.user.ownerId
          : req.user._id;

      const barcode = data.barcode || buildBarcode(req.shop._id);
      const qrData = `SMARTSTOCK:${req.shop._id}:${barcode}`;

      const duplicate = await Product.findOne({
        shopId: req.shop._id,
        barcode,
      });

      if (duplicate) {
        return res.status(409).json({
          error: `A product with barcode "${barcode}" already exists in this shop`,
        });
      }

      const product = await Product.create({
        ownerId,
        shopId: req.shop._id,
        productName: data.productName,
        sku: data.sku || barcode,
        barcode,
        qrData,
        sellingPrice: data.sellingPrice,
        buyingPrice: data.buyingPrice,
        expiryDate: data.expiryDate
          ? new Date(data.expiryDate)
          : undefined,
        manufacturingDate: data.manufacturingDate
          ? new Date(data.manufacturingDate)
          : undefined,
        size: data.size,
        color: data.color,
        brandName: data.brandName,
        category: data.category,
        quantity: data.quantity,
        lowStockThreshold: data.lowStockThreshold,
        customAttributes: data.customAttributes || {},
      });

      // Record initial stock history.
      if (data.quantity > 0) {
        await UsageHistory.create({
          ownerId,
          shopId: req.shop._id,
          productId: product._id,
          productName: product.productName,
          barcode: product.barcode,
          action: 'add',
          quantityDelta: data.quantity,
          previousStock: 0,
          newStock: data.quantity,
          performedBy: req.user._id,
          performedByName: req.user.name,
          performedByRole: req.user.role,
          reason: 'Initial inventory addition',
        });
      }

      const qrImageDataUrl = await QRCode.toDataURL(qrData);

      const productResponse =
        req.user.role === 'manager'
          ? projectProductForManager(product, req.shop)
          : {
            ...product.toObject(),
            customAttributes: product.customAttributes
              ? Object.fromEntries(product.customAttributes.entries())
              : {},
            stockStatus: getStockStatus(
              product.quantity,
              product.lowStockThreshold
            ),
          };

      return res.status(201).json({
        message: 'Product added to inventory.',
        product: productResponse,
        qrImageDataUrl,
      });
    } catch (err) {
      next(err);
    }
  }
);



router.put('/shop/:shopId/products/:productId', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }
    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product update' });
    }

    const product = await Product.findOne({ _id: req.params.productId, shopId: req.shop._id, ownerId: req.user._id });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const d = parsed.data;
    if (d.productName !== undefined) product.productName = d.productName;
    if (d.sellingPrice !== undefined) product.sellingPrice = d.sellingPrice;
    if (d.buyingPrice !== undefined) product.buyingPrice = d.buyingPrice;
    if (d.expiryDate !== undefined) product.expiryDate = d.expiryDate ? new Date(d.expiryDate) : undefined;
    if (d.manufacturingDate !== undefined) product.manufacturingDate = d.manufacturingDate ? new Date(d.manufacturingDate) : undefined;
    if (d.size !== undefined) product.size = d.size;
    if (d.color !== undefined) product.color = d.color;
    if (d.brandName !== undefined) product.brandName = d.brandName;
    if (d.category !== undefined) product.category = d.category;
    if (d.lowStockThreshold !== undefined) product.lowStockThreshold = d.lowStockThreshold;
    if (d.customAttributes !== undefined) product.customAttributes = d.customAttributes;

    await product.save();
    res.json({
      message: 'Product updated successfully.',
      product: {
        ...product.toObject(),
        customAttributes: product.customAttributes ? Object.fromEntries(product.customAttributes.entries()) : {},
        stockStatus: getStockStatus(product.quantity, product.lowStockThreshold),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/shop/:shopId/products/:productId', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }
    const deleted = await Product.findOneAndDelete({
      _id: req.params.productId,
      shopId: req.shop._id,
      ownerId: req.user._id,
    });
    if (!deleted) return res.status(404).json({ error: 'Product not found' });
    res.json({ message: 'Product deleted from inventory.' });
  } catch (err) {
    next(err);
  }
});

router.post('/shop/:shopId/products/:productId/stock', requireRole('user', 'manager'), verifyShopAccess, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
      return res.status(400).json({ error: 'Invalid product ID' });
    }
    const parsed = stockAdjustSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stock adjustment' });
    }

    const { action, quantity, reason } = parsed.data;
    const product = await Product.findOne({ _id: req.params.productId, shopId: req.shop._id });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const previousStock = product.quantity;
    const isAddition = action === 'add' || action === 'return';
    const delta = isAddition ? quantity : -quantity;
    const newStock = previousStock + delta;

    if (newStock < 0) {
      return res.status(400).json({
        error: `Insufficient stock. Available: ${previousStock}, requested deduction: ${quantity}`,
      });
    }

    product.quantity = newStock;
    await product.save();

    const ownerId = req.user.role === 'manager' ? req.user.ownerId : req.user._id;
    const history = await UsageHistory.create({
      ownerId,
      shopId: req.shop._id,
      productId: product._id,
      productName: product.productName,
      barcode: product.barcode,
      action,
      quantityDelta: delta,
      previousStock,
      newStock,
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByRole: req.user.role,
      reason: reason || `Stock ${action}`,
    });

    const status = getStockStatus(newStock, product.lowStockThreshold);

    res.json({
      message: `Stock updated (${action}: ${delta > 0 ? `+${delta}` : delta}).`,
      product: req.user.role === 'manager'
        ? projectProductForManager(product, req.shop)
        : { ...product.toObject(), stockStatus: status },
      history,
      lowStockAlert: status !== 'in_stock',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/shop/:shopId/history', requireRole('user', 'manager'), verifyShopAccess, async (req, res, next) => {
  try {
    const history = await UsageHistory.find({ shopId: req.shop._id })
      .sort({ createdAt: -1 })
      .limit(150);
    res.json({ history });
  } catch (err) {
    next(err);
  }
});

export default router;
