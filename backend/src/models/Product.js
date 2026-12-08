import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true,
    },
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    productName: { type: String, required: true, trim: true, maxlength: 140 },
    sku: { type: String, trim: true, maxlength: 60 },
    barcode: { type: String, required: true, trim: true, maxlength: 80 },
    qrData: { type: String, trim: true, maxlength: 250 },
    sellingPrice: { type: Number, required: true, min: 0 },
    buyingPrice: { type: Number, required: true, min: 0, default: 0 },
    expiryDate: { type: Date },
    manufacturingDate: { type: Date },
    size: { type: String, trim: true, maxlength: 40 },
    color: { type: String, trim: true, maxlength: 40 },
    brandName: { type: String, trim: true, maxlength: 80 },
    category: { type: String, trim: true, maxlength: 60 },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 5 },
    customAttributes: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
    imageUrl: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

productSchema.index({ shopId: 1, barcode: 1 }, { unique: true });

export const Product = mongoose.model('Product', productSchema);
