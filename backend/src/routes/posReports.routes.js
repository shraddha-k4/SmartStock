import express from 'express';
import { Account } from '../models/Account.js';
import { Shop } from '../models/Shop.js';
import { Product } from '../models/Product.js';
import { Bill } from '../models/Bill.js';
import { UsageHistory } from '../models/UsageHistory.js';
import { Attendance } from '../models/Attendance.js';
import { createBillSchema } from '../validation/schemas.js';
import { requireAuth, requireRole, verifyShopAccess } from '../middleware/auth.js';
import { calculateBillTotals, getStockStatus } from '../utils/calculations.js';

const router = express.Router();

router.use(requireAuth);

function getPeriodStart(period) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (period === 'weekly') {
    start.setDate(start.getDate() - 6);
  } else if (period === 'monthly') {
    start.setDate(1);
  }
  return start;
}

router.post('/pos/shop/:shopId/bills', requireRole('manager', 'user'), verifyShopAccess, async (req, res, next) => {
  try {
    const parsed = createBillSchema.safeParse({ ...req.body, shopId: req.params.shopId });
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid bill items' });
    }

    const { customerName, customerPhone, discount, paymentMode, paymentReference, items } = parsed.data;
    const ownerId = req.user.role === 'manager' ? req.user.ownerId : req.user._id;

    // Fetch all requested products in this shop
    const productIds = items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: productIds }, shopId: req.shop._id });
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const lineItems = [];
    for (const item of items) {
      const product = productMap.get(String(item.productId));
      if (!product) {
        return res.status(404).json({ error: `Product ${item.productId} not found in this shop` });
      }
      if (product.quantity < item.quantity) {
        return res.status(400).json({
          error: `Insufficient stock for "${product.productName}". Available: ${product.quantity}`,
        });
      }
      lineItems.push({
        productId: product._id,
        productName: product.productName,
        barcode: product.barcode,
        quantity: item.quantity,
        unitSellingPrice: product.sellingPrice,
        unitBuyingPrice: product.buyingPrice,
        lineTotal: Math.round(item.quantity * product.sellingPrice * 100) / 100,
        lineCost: Math.round(item.quantity * product.buyingPrice * 100) / 100,
      });
    }

    const totals = calculateBillTotals(lineItems, discount);
    const billNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const bill = await Bill.create({
      billNumber,
      ownerId,
      shopId: req.shop._id,
      createdBy: req.user._id,
      createdByName: req.user.name,
      createdByRole: req.user.role,
      customerName: customerName || 'Walk-in Customer',
      customerPhone,
      items: lineItems,
      ...totals,
      paymentMode,
      paymentReference: paymentMode === 'online' ? (paymentReference || `ONLINE-${Date.now()}`) : undefined,
    });

    const lowStockAlerts = [];
    for (const item of items) {
      const product = productMap.get(String(item.productId));
      const prev = product.quantity;
      product.quantity = prev - item.quantity;
      await product.save();

      await UsageHistory.create({
        ownerId,
        shopId: req.shop._id,
        productId: product._id,
        productName: product.productName,
        barcode: product.barcode,
        action: 'sale',
        quantityDelta: -item.quantity,
        previousStock: prev,
        newStock: product.quantity,
        performedBy: req.user._id,
        performedByName: req.user.name,
        performedByRole: req.user.role,
        reason: `Customer Bill ${billNumber} (${paymentMode.toUpperCase()})`,
        referenceBillId: bill._id,
      });

      const status = getStockStatus(product.quantity, product.lowStockThreshold);
      if (status !== 'in_stock') {
        lowStockAlerts.push({
          productId: product._id,
          productName: product.productName,
          quantity: product.quantity,
          status,
        });
      }
    }

    const safeBill = req.user.role === 'manager' && !req.shop.managerVisibleFields?.buyingPrice
      ? {
          _id: bill._id,
          billNumber: bill.billNumber,
          shopId: bill.shopId,
          customerName: bill.customerName,
          customerPhone: bill.customerPhone,
          items: bill.items.map((i) => ({
            productId: i.productId,
            productName: i.productName,
            barcode: i.barcode,
            quantity: i.quantity,
            unitSellingPrice: i.unitSellingPrice,
            lineTotal: i.lineTotal,
          })),
          subtotal: bill.subtotal,
          discount: bill.discount,
          totalAmount: bill.totalAmount,
          paymentMode: bill.paymentMode,
          paymentReference: bill.paymentReference,
          createdByName: bill.createdByName,
          createdAt: bill.createdAt,
        }
      : bill;

    res.status(201).json({
      message: `Bill ${billNumber} generated (${paymentMode.toUpperCase()}) and sent to owner reports.`,
      bill: safeBill,
      lowStockAlerts,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/pos/shop/:shopId/bills', requireRole('user', 'manager'), verifyShopAccess, async (req, res, next) => {
  try {
    const bills = await Bill.find({ shopId: req.shop._id }).sort({ createdAt: -1 }).limit(100);
    if (req.user.role === 'manager' && !req.shop.managerVisibleFields?.buyingPrice) {
      const trimmed = bills.map((b) => ({
        _id: b._id,
        billNumber: b.billNumber,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        subtotal: b.subtotal,
        discount: b.discount,
        totalAmount: b.totalAmount,
        paymentMode: b.paymentMode,
        paymentReference: b.paymentReference,
        createdByName: b.createdByName,
        createdAt: b.createdAt,
        items: b.items.map((i) => ({
          productName: i.productName,
          quantity: i.quantity,
          unitSellingPrice: i.unitSellingPrice,
          lineTotal: i.lineTotal,
        })),
      }));
      return res.json({ bills: trimmed });
    }
    return res.json({ bills });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/shop/:shopId', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period) ? req.query.period : 'daily';
    const startDate = getPeriodStart(period);
    const startYmd = startDate.toISOString().slice(0, 10);

    const [bills, products, attendance, damagedMovements, managers, history] = await Promise.all([
      Bill.find({ shopId: req.shop._id, createdAt: { $gte: startDate } }).sort({ createdAt: -1 }),
      Product.find({ shopId: req.shop._id }),
      Attendance.find({ shopId: req.shop._id, date: { $gte: startYmd } }),
      UsageHistory.find({ shopId: req.shop._id, action: 'damaged', createdAt: { $gte: startDate } }),
      Account.find({ role: 'manager', shopId: req.shop._id, isActive: true }),
      UsageHistory.find({ shopId: req.shop._id, createdAt: { $gte: startDate } }).sort({ createdAt: -1 }).limit(50),
    ]);

    const totalSales = bills.reduce((s, b) => s + b.totalAmount, 0);
    const cashSales = bills.filter((b) => b.paymentMode === 'cash').reduce((s, b) => s + b.totalAmount, 0);
    const onlineSales = bills.filter((b) => b.paymentMode === 'online').reduce((s, b) => s + b.totalAmount, 0);
    const totalCOGS = bills.reduce((s, b) => s + b.totalCost, 0);
    const grossProfit = totalSales - totalCOGS;

    const productCostMap = new Map(products.map((p) => [String(p._id), p.buyingPrice || 0]));
    const damagedLoss = damagedMovements.reduce(
      (s, m) => s + Math.abs(m.quantityDelta) * (productCostMap.get(String(m.productId)) || 0),
      0
    );

    const workerWages = attendance.reduce((s, a) => s + (a.earnedWage || 0), 0);
    const daysMultiplier = period === 'daily' ? 1 / 30 : period === 'weekly' ? 7 / 30 : 1;
    const managerFeeExpense = Math.round(
      managers.reduce((s, m) => s + (m.monthlyFee || 0) * daysMultiplier, 0) * 100
    ) / 100;

    const net = Math.round((grossProfit - damagedLoss - workerWages - managerFeeExpense) * 100) / 100;

    res.json({
      period,
      startDate,
      shop: req.shop,
      financials: {
        billCount: bills.length,
        totalSales: Math.round(totalSales * 100) / 100,
        cashSales: Math.round(cashSales * 100) / 100,
        onlineSales: Math.round(onlineSales * 100) / 100,
        totalCOGS: Math.round(totalCOGS * 100) / 100,
        grossProfit: Math.round(grossProfit * 100) / 100,
        damagedLoss: Math.round(damagedLoss * 100) / 100,
        workerWages: Math.round(workerWages * 100) / 100,
        managerFeeExpense,
        netProfit: net > 0 ? net : 0,
        netLoss: net < 0 ? Math.abs(net) : 0,
      },
      inventory: {
        totalItems: products.length,
        totalUnits: products.reduce((s, p) => s + p.quantity, 0),
        lowStockCount: products.filter((p) => getStockStatus(p.quantity, p.lowStockThreshold) === 'low_stock').length,
        outOfStockCount: products.filter((p) => p.quantity <= 0).length,
      },
      bills,
      recentHistory: history,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/overview', requireRole('user'), async (req, res, next) => {
  try {
    const todayStart = getPeriodStart('daily');
    const todayYmd = todayStart.toISOString().slice(0, 10);

    const [shops, products, todayBills, todayAttendance] = await Promise.all([
      Shop.find({ ownerId: req.user._id }).sort({ createdAt: 1 }),
      Product.find({ ownerId: req.user._id }),
      Bill.find({ ownerId: req.user._id, createdAt: { $gte: todayStart } }),
      Attendance.find({ ownerId: req.user._id, date: todayYmd }),
    ]);

    const perShop = shops.map((shop) => {
      const sid = String(shop._id);
      const shopBills = todayBills.filter((b) => String(b.shopId) === sid);
      const shopProducts = products.filter((p) => String(p.shopId) === sid);
      const shopAttendance = todayAttendance.filter((a) => String(a.shopId) === sid);

      const dailySales = shopBills.reduce((s, b) => s + b.totalAmount, 0);
      const dailyCost = shopBills.reduce((s, b) => s + b.totalCost, 0);
      const dailyWages = shopAttendance.reduce((s, a) => s + (a.earnedWage || 0), 0);
      const net = Math.round((dailySales - dailyCost - dailyWages) * 100) / 100;

      return {
        shopId: shop._id,
        shopName: shop.name,
        shopType: shop.shopType,
        dailySales: Math.round(dailySales * 100) / 100,
        dailyProfit: net > 0 ? net : 0,
        dailyLoss: net < 0 ? Math.abs(net) : 0,
        dailyWages: Math.round(dailyWages * 100) / 100,
        billsToday: shopBills.length,
        presentWorkersToday: shopAttendance.filter((a) => a.status !== 'absent').length,
        totalProducts: shopProducts.length,
        lowStockCount: shopProducts.filter((p) => getStockStatus(p.quantity, p.lowStockThreshold) !== 'in_stock').length,
      };
    });

    const totals = perShop.reduce(
      (acc, s) => ({
        dailySales: acc.dailySales + s.dailySales,
        dailyProfit: acc.dailyProfit + s.dailyProfit,
        dailyLoss: acc.dailyLoss + s.dailyLoss,
        totalProducts: acc.totalProducts + s.totalProducts,
        lowStockCount: acc.lowStockCount + s.lowStockCount,
      }),
      { dailySales: 0, dailyProfit: 0, dailyLoss: 0, totalProducts: 0, lowStockCount: 0 }
    );

    res.json({ totals, perShop });
  } catch (err) {
    next(err);
  }
});

export default router;
