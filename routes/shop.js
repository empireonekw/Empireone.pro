const express = require('express');
const mongoose = require('mongoose');
const site = require('../config/site');
const Product = require('../models/Product');
const Review = require('../models/Review');
const Order = require('../models/Order');
const { requireAuth } = require('../middleware/core');
const { escapeRegex } = require('../utils/helpers');
const { banners, U } = require('../data/catalog');

// Category thumbnails for the home page.
const catImages = {
  Serums: 'photo-1741896135512-084b251887f7', Moisturizers: 'photo-1764694071508-e4b1efcd39bc', Cleansers: 'photo-1597931752949-98c74b5b159f',
  'Toners & Essences': 'photo-1771535626784-7de36a960c1a', 'Eye Care': 'photo-1608068811588-3a67006b7489', Masks: 'photo-1626783416763-67a92e5e7266',
  Makeup: 'photo-1548954638-082b560e0a66', 'Lip Care': 'photo-1773372238316-5f080152bcf1', 'Body Care': 'photo-1619451427882-6aaaded0cc61',
};

const router = express.Router();
const PER_PAGE = 12;

router.get('/', async (req, res) => {
  const active = { status: 'active' };
  const [featured, bestsellers, newest] = await Promise.all([
    Product.find({ ...active, featured: true }).sort({ updatedAt: -1 }).limit(8),
    Product.find(active).sort({ sales: -1, rating: -1 }).limit(8),
    Product.find(active).sort({ createdAt: -1 }).limit(8),
  ]);
  res.render('shop/home', {
    title: '', featured, bestsellers, newest, banners,
    spot: [U(catImages.Serums, 900), U(catImages['Toners & Essences'], 700)],
    productCount: await Product.countDocuments(active),
    cats: site.categories.map((c) => ({ name: c, img: catImages[c] ? U(catImages[c], 300) : null })),
  });
});

router.get('/shop', async (req, res) => {
  const { q = '', category = '', skin = '', sort = 'featured' } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const filter = { status: 'active' };
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).slice(0, 80)), 'i');
    filter.$or = [{ title: rx }, { brand: rx }, { shortDescription: rx }, { category: rx }];
  }
  if (category && site.categories.includes(category)) filter.category = category;
  if (skin && site.skinTypes.includes(skin)) filter.skinTypes = skin;
  const min = parseFloat(req.query.min), max = parseFloat(req.query.max);
  if (!isNaN(min) || !isNaN(max)) {
    filter.priceCents = {};
    if (!isNaN(min)) filter.priceCents.$gte = Math.round(min * 100);
    if (!isNaN(max)) filter.priceCents.$lte = Math.round(max * 100);
  }
  const sorts = {
    featured: { featured: -1, sales: -1 },
    newest: { createdAt: -1 },
    'price-asc': { priceCents: 1 },
    'price-desc': { priceCents: -1 },
    rating: { rating: -1, reviewCount: -1 },
    bestselling: { sales: -1 },
  };
  const [products, total] = await Promise.all([
    Product.find(filter).sort(sorts[sort] || sorts.featured).skip((page - 1) * PER_PAGE).limit(PER_PAGE),
    Product.countDocuments(filter),
  ]);
  res.render('shop/list', {
    title: category || (q ? `Search: ${q}` : 'Shop all'),
    products, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)),
    filters: { q, category, skin, sort, min: req.query.min || '', max: req.query.max || '' },
  });
});

router.get('/product/:slug', async (req, res, next) => {
  const product = await Product.findOne({ slug: req.params.slug }).populate('seller', 'name seller.storeName');
  if (!product) return next();
  const isOwner = req.user && (req.user.role === 'admin' || String(product.seller._id) === String(req.user._id));
  if (product.status !== 'active' && !isOwner) return next();

  const [reviews, related] = await Promise.all([
    Review.find({ product: product._id, status: 'visible' }).sort({ createdAt: -1 }).limit(30),
    Product.find({ status: 'active', category: product.category, _id: { $ne: product._id } }).limit(4),
  ]);

  let canReview = false;
  if (req.user) {
    const [bought, already] = await Promise.all([
      Order.exists({ user: req.user._id, 'items.product': product._id, status: { $in: ['paid', 'processing', 'shipped', 'delivered'] } }),
      Review.exists({ user: req.user._id, product: product._id }),
    ]);
    canReview = !!bought && !already;
  }
  res.render('shop/product', {
    title: product.title,
    description: product.shortDescription || product.title,
    product, reviews, related, canReview, isPreview: product.status !== 'active',
  });
});

router.post('/product/:slug/review', requireAuth, async (req, res, next) => {
  const product = await Product.findOne({ slug: req.params.slug, status: 'active' });
  if (!product) return next();
  const bought = await Order.exists({ user: req.user._id, 'items.product': product._id, status: { $in: ['paid', 'processing', 'shipped', 'delivered'] } });
  if (!bought) {
    req.flash('error', 'Only verified purchasers can review this product.');
    return res.redirect(`/product/${product.slug}#reviews`);
  }
  const rating = Math.min(5, Math.max(1, parseInt(req.body.rating, 10) || 0));
  try {
    await Review.create({
      product: product._id, user: req.user._id, authorName: req.user.name.split(' ')[0] + ' ' + (req.user.name.split(' ')[1] || '').slice(0, 1),
      rating, title: req.body.title, body: req.body.body,
    });
  } catch {
    req.flash('error', 'You have already reviewed this product.');
    return res.redirect(`/product/${product.slug}#reviews`);
  }
  await recomputeRating(product._id);
  req.flash('success', 'Thanks! Your review has been published.');
  res.redirect(`/product/${product.slug}#reviews`);
});

async function recomputeRating(productId) {
  const [agg] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)), status: 'visible' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } },
  ]);
  await Product.updateOne({ _id: productId }, { rating: agg ? Math.round(agg.avg * 10) / 10 : 0, reviewCount: agg ? agg.n : 0 });
}

module.exports = router;
module.exports.recomputeRating = recomputeRating;
