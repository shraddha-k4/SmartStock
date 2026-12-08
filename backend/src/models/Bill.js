import mongoose from 'mongoose';

const billItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true, trim: true },
    barcode: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitSellingPrice: { type: Number, required: true, min: 0 },
    unitBuyingPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    lineCost: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    billNumber: { type: String, required: true, unique: true, trim: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true, index: true },
    shopId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    createdByName: { type: String, required: true, trim: true },
    createdByRole: { type: String, enum: ['manager', 'user'], required: true },
    customerName: { type: String, trim: true, maxlength: 100, default: 'Walk-in Customer' },
    customerPhone: { type: String, trim: true, maxlength: 25 },
    items: { type: [billItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    profit: { type: Number, required: true, min: 0 },
    loss: { type: Number, required: true, min: 0 },
    paymentMode: { type: String, enum: ['cash', 'online'], required: true, index: true },
    paymentReference: { type: String, trim: true, maxlength: 100 },
  },
  { timestamps: true }
);

export const Bill = mongoose.model('Bill', billSchema);
