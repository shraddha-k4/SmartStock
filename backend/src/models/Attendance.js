import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true, index: true },
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', required: true, index: true },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    markedByName: { type: String, required: true, trim: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    status: { type: String, enum: ['present', 'half_day', 'absent'], required: true },
    overtimeHours: { type: Number, default: 0, min: 0, max: 16 },
    earnedWage: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

attendanceSchema.index({ workerId: 1, date: 1 }, { unique: true });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
