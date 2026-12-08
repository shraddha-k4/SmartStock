import express from 'express';
import mongoose from 'mongoose';
import { Worker } from '../models/Worker.js';
import { Attendance } from '../models/Attendance.js';
import { createWorkerSchema, markAttendanceSchema } from '../validation/schemas.js';
import { requireAuth, requireRole, verifyShopAccess } from '../middleware/auth.js';
import { calculateAttendanceWage } from '../utils/calculations.js';

const router = express.Router();

router.use(requireAuth);

router.get('/shop/:shopId/workers', requireRole('user', 'manager'), verifyShopAccess, async (req, res, next) => {
  try {
    const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
      ? req.query.month
      : new Date().toISOString().slice(0, 7);

    const workers = await Worker.find({ shopId: req.shop._id }).sort({ createdAt: 1 });
    const attendanceRecords = await Attendance.find({
      shopId: req.shop._id,
      date: { $regex: `^${month}` },
    });

    const enriched = workers.map((w) => {
      const records = attendanceRecords.filter((a) => String(a.workerId) === String(w._id));
      const presentDays = records.filter((r) => r.status === 'present').length;
      const halfDays = records.filter((r) => r.status === 'half_day').length;
      const absentDays = records.filter((r) => r.status === 'absent').length;
      const overtimeHours = records.reduce((sum, r) => sum + (r.overtimeHours || 0), 0);
      const earnedSalary = Math.round(records.reduce((sum, r) => sum + (r.earnedWage || 0), 0) * 100) / 100;

      const base = {
        _id: w._id,
        shopId: w.shopId,
        name: w.name,
        phone: w.phone,
        roleTitle: w.roleTitle,
        isActive: w.isActive,
        month,
        presentDays,
        halfDays,
        absentDays,
        overtimeHours,
      };

      if (req.user.role === 'user') {
        return {
          ...base,
          dailyWage: w.dailyWage,
          earnedSalary,
        };
      }
      return base;
    });

    res.json({ workers: enriched, month });
  } catch (err) {
    next(err);
  }
});

router.post('/shop/:shopId/workers', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    const parsed = createWorkerSchema.safeParse({ ...req.body, shopId: req.params.shopId });
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid worker details' });
    }

    const worker = await Worker.create({
      ownerId: req.user._id,
      shopId: req.shop._id,
      name: parsed.data.name,
      phone: parsed.data.phone,
      roleTitle: parsed.data.roleTitle || 'Shop Worker',
      dailyWage: parsed.data.dailyWage,
    });

    res.status(201).json({ message: 'Worker added successfully.', worker });
  } catch (err) {
    next(err);
  }
});

router.patch('/shop/:shopId/workers/:workerId', requireRole('user'), verifyShopAccess, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.workerId)) {
      return res.status(400).json({ error: 'Invalid worker ID' });
    }
    const worker = await Worker.findOne({ _id: req.params.workerId, shopId: req.shop._id, ownerId: req.user._id });
    if (!worker) return res.status(404).json({ error: 'Worker not found' });

    const { name, phone, roleTitle, dailyWage, isActive } = req.body || {};
    if (name !== undefined) worker.name = String(name).trim().slice(0, 100);
    if (phone !== undefined) worker.phone = String(phone).trim().slice(0, 25);
    if (roleTitle !== undefined) worker.roleTitle = String(roleTitle).trim().slice(0, 60);
    if (dailyWage !== undefined) worker.dailyWage = Math.max(0, Number(dailyWage));
    if (typeof isActive === 'boolean') worker.isActive = isActive;

    await worker.save();
    res.json({ message: 'Worker details updated.', worker });
  } catch (err) {
    next(err);
  }
});

router.post('/shop/:shopId/attendance', requireRole('user', 'manager'), verifyShopAccess, async (req, res, next) => {
  try {
    const parsed = markAttendanceSchema.safeParse({ ...req.body, shopId: req.params.shopId });
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid attendance payload' });
    }

    const { date, records } = parsed.data;
    const ownerId = req.user.role === 'manager' ? req.user.ownerId : req.user._id;
    const workerIds = records.map((r) => r.workerId);
    const workers = await Worker.find({ _id: { $in: workerIds }, shopId: req.shop._id });
    const workerMap = new Map(workers.map((w) => [String(w._id), w]));

    const savedRecords = [];
    for (const entry of records) {
      const worker = workerMap.get(String(entry.workerId));
      if (!worker) {
        return res.status(404).json({ error: `Worker ${entry.workerId} does not belong to this shop` });
      }
      const earnedWage = calculateAttendanceWage({
        dailyWage: worker.dailyWage,
        status: entry.status,
        overtimeHours: entry.overtimeHours,
      });

      const doc = await Attendance.findOneAndUpdate(
        { workerId: worker._id, date },
        {
          ownerId,
          shopId: req.shop._id,
          workerId: worker._id,
          markedBy: req.user._id,
          markedByName: req.user.name,
          date,
          status: entry.status,
          overtimeHours: entry.overtimeHours || 0,
          earnedWage,
          notes: entry.notes,
        },
        { upsert: true, new: true }
      );
      savedRecords.push(doc);
    }

    res.json({
      message: `Attendance recorded for ${date}. Worker salaries recalculated dynamically.`,
      records: savedRecords,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/shop/:shopId/attendance', requireRole('user', 'manager'), verifyShopAccess, async (req, res, next) => {
  try {
    const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : null;
    const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
      ? req.query.month
      : new Date().toISOString().slice(0, 7);

    const filter = { shopId: req.shop._id };
    if (date) filter.date = date;
    else filter.date = { $regex: `^${month}` };

    const records = await Attendance.find(filter)
      .populate('workerId', 'name roleTitle dailyWage')
      .sort({ date: -1 });

    const sanitized = req.user.role === 'manager'
      ? records.map((r) => ({
          _id: r._id,
          date: r.date,
          status: r.status,
          overtimeHours: r.overtimeHours,
          markedByName: r.markedByName,
          notes: r.notes,
          worker: r.workerId ? { _id: r.workerId._id, name: r.workerId.name, roleTitle: r.workerId.roleTitle } : null,
        }))
      : records;

    res.json({ attendance: sanitized });
  } catch (err) {
    next(err);
  }
});

export default router;
