const { Schema, model } = require('mongoose');

const itemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    seller: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    title: String,
    brand: String,
    sku: String,
    image: String,
    priceCents: Number,
    qty: Number,
    fulfillment: {
      status: { type: String, enum: ['unfulfilled', 'shipped', 'delivered'], default: 'unfulfilled' },
      carrier: String,
      trackingNumber: String,
      shippedAt: Date,
    },
  },
  { _id: true }
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    email: String,
    items: [itemSchema],
    subtotalCents: Number,
    shippingCents: Number,
    taxCents: { type: Number, default: 0 },
    totalCents: Number,
    shippingAddress: {
      name: String, line1: String, line2: String, city: String, state: String, postalCode: String, country: String, phone: String,
    },
    status: {
      type: String,
      enum: ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'],
      default: 'pending',
      index: true,
    },
    payment: {
      provider: { type: String, default: 'stripe' },
      sessionId: { type: String, index: true },
      paymentIntentId: String,
      status: String,
    },
    paidAt: Date,
    notes: String,
  },
  { timestamps: true }
);

module.exports = model('Order', orderSchema);
