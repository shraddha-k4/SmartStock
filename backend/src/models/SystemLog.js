import mongoose from 'mongoose';

const systemLogSchema = new mongoose.Schema(
  {
    level: { type: String, enum: ['info', 'warn', 'error', 'security'], required: true, index: true },
    category: { type: String, enum: ['auth', 'billing', 'inventory', 'system', 'security'], default: 'system' },
    message: { type: String, required: true, maxlength: 300 },
    path: { type: String, maxlength: 200 },
    method: { type: String, maxlength: 12 },
    statusCode: { type: Number },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
    actorRole: { type: String, maxlength: 20 },
    resolved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const SystemLog = mongoose.model('SystemLog', systemLogSchema);
