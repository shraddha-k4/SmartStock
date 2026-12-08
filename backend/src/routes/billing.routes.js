import express from 'express';
import { Account } from '../models/Account.js';
import { PaymentRecord } from '../models/PaymentRecord.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { verifyWebhookSignature } from '../utils/crypto.js';

const router = express.Router();

const PLAN_PRICES = {
  starter: 999,
  growth: 2499,
  enterprise: 4999,
};

router.get('/my-subscription', requireAuth, requireRole('user'), async (req, res, next) => {
  try {
    const records = await PaymentRecord.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(20);
    res.json({
      subscription: req.user.subscription,
      plans: PLAN_PRICES,
      records,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/pay', requireAuth, requireRole('user'), async (req, res, next) => {
  try {
    const { plan = 'starter', method = 'online', referenceId } = req.body || {};
    if (!PLAN_PRICES[plan]) {
      return res.status(400).json({ error: 'Invalid subscription plan selected' });
    }

    const amount = PLAN_PRICES[plan];
    const ref = referenceId && String(referenceId).trim()
      ? String(referenceId).trim().slice(0, 100)
      : `PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const record = await PaymentRecord.create({
      userId: req.user._id,
      amount,
      plan,
      status: 'paid',
      method: String(method).slice(0, 40),
      referenceId: ref,
      verifiedByAdmin: false,
      paidAt: new Date(),
    });

    req.user.subscription = {
      status: 'paid',
      plan,
      amount,
      currency: 'INR',
      lastPaidAt: new Date(),
      nextDueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      transactionId: ref,
    };
    await req.user.save();

    res.json({
      message: 'Subscription payment recorded successfully.',
      subscription: req.user.subscription,
      record,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Signed payment gateway webhook endpoint protected by HMAC-SHA256 signature verification.
 */
router.post('/webhook', async (req, res, next) => {
  try {
    const signature = req.get('X-Webhook-Signature');
    const rawBody = req.rawBody || JSON.stringify(req.body);
    if (!verifyWebhookSignature(rawBody, signature)) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }

    const { userId, plan = 'starter', referenceId, status } = req.body || {};
    if (!userId || !['paid', 'failed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid webhook payload' });
    }

    const user = await Account.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const amount = PLAN_PRICES[plan] || 999;
    await PaymentRecord.create({
      userId: user._id,
      amount,
      plan,
      status,
      method: 'webhook',
      referenceId: String(referenceId || `WH-${Date.now()}`),
      paidAt: status === 'paid' ? new Date() : undefined,
    });

    if (status === 'paid') {
      user.subscription = {
        status: 'paid',
        plan,
        amount,
        currency: 'INR',
        lastPaidAt: new Date(),
        nextDueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        transactionId: String(referenceId || `WH-${Date.now()}`),
      };
      await user.save();
    }

    return res.json({ received: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
