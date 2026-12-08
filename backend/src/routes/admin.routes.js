import express from 'express';
import mongoose from 'mongoose';
import { Account } from '../models/Account.js';
import { Shop } from '../models/Shop.js';
import { PaymentRecord } from '../models/PaymentRecord.js';
import { SystemLog } from '../models/SystemLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/overview', async (_req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      paidUsers,
      pendingUsers,
      overdueUsers,
      totalShops,
      totalManagers,
      unresolvedIssues,
      paidRecords,
    ] = await Promise.all([
      Account.countDocuments({ role: 'user' }),
      Account.countDocuments({ role: 'user', isActive: true, isSuspended: false }),
      Account.countDocuments({ role: 'user', isSuspended: true }),
      Account.countDocuments({ role: 'user', 'subscription.status': 'paid' }),
      Account.countDocuments({ role: 'user', 'subscription.status': 'pending' }),
      Account.countDocuments({ role: 'user', 'subscription.status': 'overdue' }),
      Shop.countDocuments(),
      Account.countDocuments({ role: 'manager' }),
      SystemLog.countDocuments({ resolved: false, level: { $in: ['error', 'security'] } }),
      PaymentRecord.find({ status: 'paid' }).select('amount'),
    ]);

    const totalRevenue = paidRecords.reduce((sum, rec) => sum + (rec.amount || 0), 0);

    res.json({
      stats: {
        totalUsers,
        activeUsers,
        suspendedUsers,
        paidUsers,
        pendingUsers,
        overdueUsers,
        totalShops,
        totalManagers,
        unresolvedIssues,
        totalRevenue,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const users = await Account.find({ role: 'user' }).sort({ createdAt: -1 });
    const shops = await Shop.aggregate([
      { $group: { _id: '$ownerId', count: { $sum: 1 } } },
    ]);
    const shopMap = new Map(shops.map((s) => [String(s._id), s.count]));

    const result = users.map((u) => ({
      ...u.toSafeJSON(),
      actualShopCount: shopMap.get(String(u._id)) || 0,
    }));

    res.json({ users: result });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:userId/access', async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const { isActive, isSuspended, suspensionReason } = req.body || {};
    const user = await Account.findOne({ _id: userId, role: 'user' });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (typeof isActive === 'boolean') user.isActive = isActive;
    if (typeof isSuspended === 'boolean') {
      user.isSuspended = isSuspended;
      if (isSuspended) {
        user.tokenVersion += 1; // Immediately invalidate active sessions
      }
    }
    if (suspensionReason !== undefined) {
      user.suspensionReason = String(suspensionReason).slice(0, 250);
    }

    await user.save();

    res.json({
      message: user.isSuspended ? 'User access suspended.' : 'User access updated.',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:userId/subscription', async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const { status, plan, amount } = req.body || {};
    if (!['paid', 'pending', 'overdue'].includes(status)) {
      return res.status(400).json({ error: 'Status must be paid, pending, or overdue' });
    }

    const user = await Account.findOne({ _id: userId, role: 'user' });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const nextAmount = amount !== undefined ? Math.max(0, Number(amount)) : (user.subscription?.amount ?? 999);
    const nextPlan = ['starter', 'growth', 'enterprise'].includes(plan) ? plan : (user.subscription?.plan ?? 'starter');

    user.subscription.status = status;
    user.subscription.plan = nextPlan;
    user.subscription.amount = nextAmount;

    if (status === 'paid') {
      user.subscription.lastPaidAt = new Date();
      user.subscription.nextDueAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const refId = `ADM-${Date.now()}-${String(user._id).slice(-4)}`;
      user.subscription.transactionId = refId;

      await PaymentRecord.create({
        userId: user._id,
        amount: nextAmount,
        plan: nextPlan,
        status: 'paid',
        method: 'admin_verified',
        referenceId: refId,
        verifiedByAdmin: true,
        paidAt: new Date(),
      });
    }

    await user.save();

    res.json({
      message: `Subscription marked as ${status}.`,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/payments', async (_req, res, next) => {
  try {
    const [records, users] = await Promise.all([
      PaymentRecord.find().populate('userId', 'name email phone').sort({ createdAt: -1 }).limit(100),
      Account.find({ role: 'user' }).select('name email phone subscription'),
    ]);

    res.json({
      records,
      pendingAccounts: users.filter((u) => u.subscription?.status !== 'paid').map((u) => u.toSafeJSON()),
      paidAccounts: users.filter((u) => u.subscription?.status === 'paid').map((u) => u.toSafeJSON()),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/logs', async (_req, res, next) => {
  try {
    const logs = await SystemLog.find().sort({ createdAt: -1 }).limit(100);
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

router.patch('/logs/:logId/resolve', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.logId)) {
      return res.status(400).json({ error: 'Invalid log ID' });
    }
    const log = await SystemLog.findByIdAndUpdate(
      req.params.logId,
      { resolved: true },
      { new: true }
    );
    if (!log) return res.status(404).json({ error: 'Log not found' });
    res.json({ message: 'Issue marked as resolved', log });
  } catch (err) {
    next(err);
  }
});

export default router;
