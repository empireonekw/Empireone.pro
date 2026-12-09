const express = require('express');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const mongoose = require('mongoose');
const site = require('../config/site');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { requireRole } = require('../middleware/core');
const { toCents, slugify, isValidGTIN } = require('../utils/helpers');
const { rollupStatus } = require('../services/orders');

const router = express.Router();
router.use(requireRole('seller', 'admin'));

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '..', 'public', 'uploads'),
    filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 4 * 1024 * 1024, files: 6 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)),
});

const own = (req) => (req.user.role === 'admin' ? {} : { seller: req.user._id });
const PAID = ['paid', 'processing', 'shipped', 'delivered'];

router.get('/', async (req, res) => {
  const sellerId = new mongoose.Types.ObjectId(String(req.user._id));
  const [products, pending, lowStock, agg, recent] = await Promise.all([
    Product.countDocuments({ seller: sellerId }),
    Product.countDocuments({ seller: sellerId, status: 'pending' }),
    Product.find({ seller: sellerId, status: 'active', stock: { $lte: 5 } }).limit(5),
    Order.aggregate([
      { $match: { status: { $in: PAID }, 'items.seller': sellerId } },
      { $unwind: '$items' },
      { $match: { 'items.seller': sellerId } },
      { $group: { _id: null, gross: { $sum: { $multiply: ['$items.priceCents', '$items.qty'] } }, units: { $sum: '$items.qty' }, orders: { $addToSet: '$_id' },
        open: { $sum: { $cond: [{ $eq: ['$items.fulfillment.status', 'unfulfilled'] }, 1, 0] } } } },
    ]),
    Order.find({ status: { $in: PAID }, 'items.seller': sellerId }).sort({ createdAt: -1 }).limit(6),
  ]);
  const a = agg[0] || { gross: 0, units: 0, orders: [], open: 0 };
  const commission = Math.round(a.gross * site.commissionPercent / 100);
  res.render('seller/dashboard', {
    title: 'Seller dashboard',
    stats: { products, pending, gross: a.gross, commission, net: a.gross - commission, units: a.units, orders: a.orders.length, open: a.open },
    lowStock, recent, sellerId: String(sellerId),
  });
});

router.get('/products', async (req, res) => {
  const products = await Product.find(own(req)).sort({ updatedAt: -1 }).populate('seller', 'name seller.storeName');
  res.render('seller/products', { title: 'My products', products });
});

router.get('/products/new', (req, res) => {
  res.render('seller/product-form', { title: 'Add product', product: { skinTypes: [], keyBenefits: [], images: [], countryOfOrigin: 'United States' }, errors: [] });
});

router.get('/products/:id/edit', async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next();
  const product = await Product.findOne({ _id: req.params.id, ...own(req) });
  if (!product) return next();
  res.render('seller/product-form', { title: 'Edit product', product, errors: [] });
});

function readForm(req, existing) {
  const b = req.body;
  const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  const uploaded = (req.files || []).map((f) => '/uploads/' + f.filename);
  const urls = String(b.imageUrls || '').split(/\s*\n\s*/).map((s) => s.trim()).filter((s) => /^(https:\/\/|\/)/.test(s));
  const kept = list(b.keepImages).filter((u) => existing && existing.images.includes(u));
  const data = {
    title: String(b.title || '').trim(),
    brand: String(b.brand || '').trim(),
    category: b.category,
    shortDescription: String(b.shortDescription || '').trim(),
    description: String(b.description || '').trim(),
    keyBenefits: String(b.keyBenefits || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 8),
    ingredients: String(b.ingredients || '').trim(),
    howToUse: String(b.howToUse || '').trim(),
    warnings: String(b.warnings || '').trim(),
    size: String(b.size || '').trim(),
    skinTypes: list(b.skinTypes).filter((s) => site.skinTypes.includes(s)),
    priceCents: toCents(b.price),
    compareAtCents: b.compareAt ? toCents(b.compareAt) : undefined,
    sku: String(b.sku || '').trim(),
    gtin: String(b.gtin || '').replace(/\D/g, ''),
    countryOfOrigin: String(b.countryOfOrigin || '').trim() || 'United States',
    stock: Math.max(0, parseInt(b.stock, 10) || 0),
    images: [...kept, ...uploaded, ...urls].slice(0, 8),
  };
  const errors = [];
  if (data.title.length < 3) errors.push('Title is required.');
  if (!data.brand) errors.push('Brand is required.');
  if (!site.categories.includes(data.category)) errors.push('Choose a category.');
  if (data.priceCents < 50) errors.push('Price must be at least $0.50.');
  if (data.compareAtCents && data.compareAtCents <= data.priceCents) errors.push('“Compare at” price must be higher than the price (or leave it blank).');
  if (!data.sku) errors.push('SKU is required.');
  if (data.gtin && !isValidGTIN(data.gtin)) errors.push('GTIN/UPC check digit is invalid. Use the GS1-issued barcode number.');
  if (data.ingredients.length < 5) errors.push('Full ingredient list (INCI) is required for cosmetics.');
  if (/\b(cure|cures|treat|treats|heal|heals|prevent acne|eliminates? wrinkles|FDA[- ]approved)\b/i.test(data.title + ' ' + data.shortDescription + ' ' + data.description)) {
    errors.push('Remove drug claims (cure/treat/heal/FDA-approved). Cosmetics may only describe appearance, e.g. “visibly reduces the look of fine lines.”');
  }
  return { data, errors };
}

const uploadMw = (req, res, next) => upload.array('images', 6)(req, res, (err) => {
  if (err) { err.status = 400; err.message = 'Image upload failed: ' + err.message; }
  next(err);
});

router.post('/products', uploadMw, async (req, res) => {
  const { data, errors } = readForm(req);
  if (errors.length) return res.status(400).render('seller/product-form', { title: 'Add product', product: data, errors });
  let slug = slugify(`${data.brand} ${data.title}`);
  if (await Product.exists({ slug })) slug += '-' + crypto.randomBytes(2).toString('hex');
  const isAdmin = req.user.role === 'admin';
  await Product.create({ ...data, slug, seller: req.user._id, status: req.body.saveAs === 'draft' ? 'draft' : isAdmin ? 'active' : 'pending' });
  req.flash('success', isAdmin ? 'Product published.' : 'Product submitted for review. It goes live once approved by our team.');
  res.redirect('/seller/products');
});

router.post('/products/:id', uploadMw, async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next();
  const product = await Product.findOne({ _id: req.params.id, ...own(req) });
  if (!product) return next();
  const { data, errors } = readForm(req, product);
  if (errors.length) return res.status(400).render('seller/product-form', { title: 'Edit product', product: { ...product.toObject(), ...data }, errors });
  Object.assign(product, data);
  if (req.body.saveAs === 'draft') product.status = 'draft';
  else if (req.user.role !== 'admin' && product.status !== 'active') product.status = 'pending';
  else if (req.user.role === 'admin' && product.status === 'draft') product.status = 'active';
  await product.save();
  req.flash('success', 'Product saved.');
  res.redirect('/seller/products');
});

router.post('/products/:id/delete', async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Product.deleteOne({ _id: req.params.id, ...own(req) });
  req.flash('success', 'Product deleted.');
  res.redirect('/seller/products');
});

router.post('/products/:id/stock', async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Product.updateOne({ _id: req.params.id, ...own(req) }, { stock: Math.max(0, parseInt(req.body.stock, 10) || 0) });
  res.redirect('/seller/products');
});

router.get('/orders', async (req, res) => {
  const q = { status: { $in: PAID } };
  if (req.user.role !== 'admin') q['items.seller'] = req.user._id;
  const orders = await Order.find(q).sort({ createdAt: -1 }).limit(200);
  res.render('seller/orders', { title: 'Orders to fulfil', orders, me: String(req.user._id), isAdmin: req.user.role === 'admin' });
});

router.post('/orders/:id/ship', async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next();
  const order = await Order.findById(req.params.id);
  if (!order || !PAID.includes(order.status)) return next();
  const carrier = String(req.body.carrier || '').trim().slice(0, 40);
  const trackingNumber = String(req.body.trackingNumber || '').trim().slice(0, 60);
  const markDelivered = req.body.delivered === '1';
  if (!markDelivered && (!carrier || !trackingNumber)) {
    req.flash('error', 'Carrier and tracking number are required (Walmart requires valid tracking on every shipment).');
    return res.redirect('/seller/orders');
  }
  for (const item of order.items) {
    if (req.user.role !== 'admin' && String(item.seller) !== String(req.user._id)) continue;
    if (markDelivered) { if (item.fulfillment.status === 'shipped') item.fulfillment.status = 'delivered'; continue; }
    if (item.fulfillment.status !== 'unfulfilled') continue;
    item.fulfillment = { status: 'shipped', carrier, trackingNumber, shippedAt: new Date() };
  }
  order.status = rollupStatus(order);
  await order.save();
  req.flash('success', `Order ${order.orderNumber} updated.`);
  res.redirect('/seller/orders');
});

module.exports = router;
