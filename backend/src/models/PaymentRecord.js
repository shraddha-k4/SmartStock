import mongoose from 'mongoose';

const paymentRecordSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR', maxlength: 10 },
    plan: { type: String, enum: ['starter', 'growth', 'enterprise'], default: 'starter' },
    status: { type: String, enum: ['paid', 'pending', 'failed'], default: 'pending', index: true },
    method: { type: String, trim: true, maxlength: 40, default: 'online' },
    referenceId: { type: String, trim: true, maxlength: 120 },
    verifiedByAdmin: { type: Boolean, default: false },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

export const PaymentRecord = mongoose.model('PaymentRecord', paymentRecordSchema);
