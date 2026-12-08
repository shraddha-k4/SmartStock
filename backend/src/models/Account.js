import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['pending', 'paid', 'overdue'],
      default: 'pending',
    },
    plan: {
      type: String,
      enum: ['starter', 'growth', 'enterprise'],
      default: 'starter',
    },
    amount: { type: Number, default: 999, min: 0 },
    currency: { type: String, default: 'INR' },
    lastPaidAt: { type: Date },
    nextDueAt: { type: Date },
    transactionId: { type: String },
  },
  { _id: false }
);

const accountSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['admin', 'user', 'manager'],
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      unique: true,
    },
    loginId: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      unique: true,
    },
    phone: { type: String, trim: true, maxlength: 25 },
    passwordHash: { type: String, required: true, select: false },
    isActive: { type: Boolean, default: true },
    isSuspended: { type: Boolean, default: false },
    suspensionReason: { type: String, trim: true, maxlength: 250 },

    // Manager-specific fields
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      index: true,
    },
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      index: true,
    },
    monthlyFee: { type: Number, default: 0, min: 0 },

    // User (Shop Owner) onboarding & subscription fields
    onboardingCompleted: { type: Boolean, default: false },
    shopCount: { type: Number, default: 0, min: 0 },
    shopStructure: { type: String, enum: ['same', 'different'], default: 'same' },
    subscription: { type: subscriptionSchema, default: () => ({}) },

    // Multi-Factor Authentication (TOTP)
    mfa: {
      enabled: { type: Boolean, default: false },
      encryptedSecret: { type: String, select: false },
    },

    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

accountSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: String(this._id),
    role: this.role,
    name: this.name,
    email: this.email,
    loginId: this.loginId,
    phone: this.phone,
    isActive: this.isActive,
    isSuspended: this.isSuspended,
    suspensionReason: this.suspensionReason,
    ownerId: this.ownerId ? String(this.ownerId) : undefined,
    shopId: this.shopId ? String(this.shopId) : undefined,
    monthlyFee: this.monthlyFee,
    onboardingCompleted: this.onboardingCompleted,
    shopCount: this.shopCount,
    shopStructure: this.shopStructure,
    subscription: this.subscription,
    mfaEnabled: Boolean(this.mfa?.enabled),
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export const Account = mongoose.model('Account', accountSchema);
