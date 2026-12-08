import mongoose from 'mongoose';

const usageHistorySchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true, index: true },
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productName: { type: String, required: true, trim: true },
    barcode: { type: String, trim: true },
    action: {
      type: String,
      enum: ['add', 'issue', 'return', 'sale', 'adjust', 'damaged'],
      required: true,
      index: true,
    },
    quantityDelta: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    performedByName: { type: String, required: true },
    performedByRole: { type: String, enum: ['user', 'manager', 'admin'], required: true },
    reason: { type: String, trim: true, maxlength: 200 },
    referenceBillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill' },
  },
  { timestamps: true }
);

export const UsageHistory = mongoose.model('UsageHistory', usageHistorySchema);
