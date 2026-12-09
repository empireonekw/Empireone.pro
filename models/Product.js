const { Schema, model } = require('mongoose');

const productSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, index: true },
    brand: { type: String, required: true, trim: true, maxlength: 60 },
    seller: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, required: true, index: true },
    shortDescription: { type: String, trim: true, maxlength: 240 },
    description: { type: String, trim: true, maxlength: 5000 },
    keyBenefits: [{ type: String, trim: true, maxlength: 160 }],
    ingredients: { type: String, trim: true, maxlength: 4000 }, // full INCI list
    howToUse: { type: String, trim: true, maxlength: 2000 },
    warnings: { type: String, trim: true, maxlength: 2000 },
    size: { type: String, trim: true, maxlength: 60 }, // e.g. 30 ml / 1.0 fl oz
    skinTypes: [{ type: String }],
    priceCents: { type: Number, required: true, min: 0 },
    compareAtCents: { type: Number, min: 0 },
    sku: { type: String, required: true, trim: true, maxlength: 60 },
    gtin: { type: String, trim: true, maxlength: 14 }, // GS1 UPC/EAN — required by Walmart Marketplace
    countryOfOrigin: { type: String, trim: true, default: 'United States' },
    stock: { type: Number, default: 0, min: 0 },
    images: [{ type: String }],
    status: { type: String, enum: ['draft', 'pending', 'active', 'rejected'], default: 'pending', index: true },
    rejectionReason: String,
    featured: { type: Boolean, default: false },
    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    sales: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.virtual('image').get(function () {
  return (this.images && this.images[0]) || '/img/product.svg?label=' + encodeURIComponent(this.brand || 'EmpireOne');
});
productSchema.set('toObject', { virtuals: true });
productSchema.set('toJSON', { virtuals: true });

module.exports = model('Product', productSchema);
