import mongoose from 'mongoose';

const fieldToggleSchema = new mongoose.Schema(
  {
    productName: { type: Boolean, default: true },
    sellingPrice: { type: Boolean, default: true },
    buyingPrice: { type: Boolean, default: true },
    expiryDate: { type: Boolean, default: false },
    manufacturingDate: { type: Boolean, default: false },
    size: { type: Boolean, default: false },
    color: { type: Boolean, default: false },
    brandName: { type: Boolean, default: true },
  },
  { _id: false }
);

const customFieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 40 },
    label: { type: String, required: true, trim: true, maxlength: 60 },
    type: { type: String, enum: ['text', 'number', 'date'], default: 'text' },
    visibleToManager: { type: Boolean, default: true },
  },
  { _id: false }
);

const shopSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    shopType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      default: 'General Store',
    },
    address: { type: String, trim: true, maxlength: 200 },
    phone: { type: String, trim: true, maxlength: 25 },
    fieldConfig: { type: fieldToggleSchema, default: () => ({}) },
    managerVisibleFields: {
      type: fieldToggleSchema,
      default: () => ({
        productName: true,
        sellingPrice: true,
        buyingPrice: false,
        expiryDate: false,
        manufacturingDate: false,
        size: false,
        color: false,
        brandName: true,
      }),
    },
    customFields: { type: [customFieldSchema], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Shop = mongoose.model('Shop', shopSchema);
