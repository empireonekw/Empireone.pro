const express = require('express');
const mongoose = require('mongoose');
const site = require('../config/site');
const stripe = require('../utils/stripe');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Review = require('../models/Review');
const Message = require('../models/Message');
const { requireRole } = require('../middleware/core');
const { escapeRegex } = require('../utils/helpers');
const { recomputeRating } = require('./shop');

const router = express.Router();
router.use(requireRole('admin'));
const PAID = ['paid', 'processing', 'shipped', 'delivered'];
const back = (req, res, fallback) => res.redirect(req.get('referer') || fallback);
const idOk = (req, res, next) => (mongoose.isValidObjectId(req.params.id) ? next() : res.status(404).render('error', { title: 'Not found', message: 'Invalid id.' }));

router.get('/', async (req, res) => {
  const since = new Date(Date.now() - 30 * 864e5);
  const [rev, rev30, orders, users, sellers, pendingSellers, pendingProducts, openMessages, recent, daily] = await Promise.all([
    Order.aggregate([{ $match: { status: { $in: PAID } } }, { $group: { _id: null, t: { $sum: '$totalCents' }, n: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { status: { $in: PAID }, paidAt: { $gte: since } } }, { $group: { _id: null, t: { $sum: '$totalCents' }, n: { $sum: 1 } } }]),
    Order.countDocuments({ status: { $ne: 'pending' } }),
    User.countDocuments(),
    User.countDocuments({ role: 'seller' }),
    User.countDocuments({ 'seller.status': 'pending' }),
    Product.countDocuments({ status: 'pending' }),
    Message.countDocuments({ status: 'open' }),
    Order.find({ status: { $ne: 'pending' } }).sort({ createdAt: -1 }).limit(8).populate('user', 'name'),
    Order.aggregate([
      { $match: { status: { $in: PAID }, paidAt: { $gte: new Date(Date.now() - 14 * 864e5) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt' } }, t: { $sum: '$totalCents' } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const days = [...Array(14)].map((_, i) => {
    const d = new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10);
    return { d, t: (daily.find((x) => x._id === d) || { t: 0 }).t };
  });
  res.render('admin/dashboard', {
    title: 'Admin dashboard',
    s: {
      revenue: rev[0] ? rev[0].t : 0, paidOrders: rev[0] ? rev[0].n : 0,
      revenue30: rev30[0] ? rev30[0].t : 0, orders30: rev30[0] ? rev30[0].n : 0,
      orders, users, sellers, pendingSellers, pendingProducts, openMessages,
    },
    recent, days,
  });
});

/* ── Users & sellers ─────────────────────────────────────── */
router.get('/users', async (req, res) => {
  const { q = '', role = '', seller = '' } = req.query;
  const f = {};
  if (q) f.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, { email: new RegExp(escapeRegex(q), 'i') }];
  if (['buyer', 'seller', 'admin'].includes(role)) f.role = role;
  if (seller === 'pending') f['seller.status'] = 'pending';
  const users = await User.find(f).sort({ createdAt: -1 }).limit(300);
  res.render('admin/users', { title: 'Users & sellers', users, f: { q, role, seller } });
});

router.post('/users/:id/seller', idOk, async (req, res) => {
  const approve = req.body.decision === 'approve';
  const u = await User.findById(req.params.id);
  if (u && u.role !== 'admin') {
    u.seller.status = approve ? 'approved' : 'rejected';
    u.seller.decidedAt = new Date();
    u.role = approve ? 'seller' : 'buyer';
    await u.save();
    req.flash('success', `${u.name} ${approve ? 'approved as seller' : 'seller application rejected'}.`);
  }
  back(req, res, '/admin/users');
});

router.post('/users/:id/role', idOk, async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) req.flash('error', 'You cannot change your own role.');
  else if (['buyer', 'seller', 'admin'].includes(req.body.role)) {
    const upd = { role: req.body.role };
    if (req.body.role === 'seller') upd['seller.status'] = 'approved';
    await User.updateOne({ _id: req.params.id }, upd);
    req.flash('success', 'Role updated.');
  }
  back(req, res, '/admin/users');
});

router.post('/users/:id/status', idOk, async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) req.flash('error', 'You cannot suspend yourself.');
  else {
    const status = req.body.status === 'suspended' ? 'suspended' : 'active';
    await User.updateOne({ _id: req.params.id }, { status });
    if (status === 'suspended') await Product.updateMany({ seller: req.params.id, status: 'active' }, { status: 'draft' });
    req.flash('success', `User ${status}.`);
  }
  back(req, res, '/admin/users');
});

/* ── Products / catalog moderation ───────────────────────── */
router.get('/products', async (req, res) => {
  const { status = '', q = '' } = req.query;
  const f = {};
  if (['draft', 'pending', 'active', 'rejected'].includes(status)) f.status = status;
  if (q) f.$or = [{ title: new RegExp(escapeRegex(q), 'i') }, { brand: new RegExp(escapeRegex(q), 'i') }, { sku: q }, { gtin: q }];
  const products = await Product.find(f).sort({ status: 1, updatedAt: -1 }).limit(300).populate('seller', 'name seller.storeName');
  res.render('admin/products', { title: 'Catalog moderation', products, f: { status, q } });
});

router.post('/products/:id/status', idOk, async (req, res) => {
  const status = req.body.status;
  if (['active', 'rejected', 'draft', 'pending'].includes(status)) {
    await Product.updateOne({ _id: req.params.id }, { status, rejectionReason: status === 'rejected' ? String(req.body.reason || '').slice(0, 300) : undefined });
    req.flash('success', `Product ${status === 'active' ? 'approved & live' : status}.`);
  }
  back(req, res, '/admin/products');
});

router.post('/products/:id/feature', idOk, async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (p) { p.featured = !p.featured; await p.save(); }
  back(req, res, '/admin/products');
});

router.post('/products/:id/delete', idOk, async (req, res) => {
  await Product.deleteOne({ _id: req.params.id });
  req.flash('success', 'Product deleted.');
  back(req, res, '/admin/products');
});

/* ── Orders ──────────────────────────────────────────────── */
router.get('/orders', async (req, res) => {
  const { status = '', q = '' } = req.query;
  const f = status ? { status } : { status: { $ne: 'pending' } };
  if (q) f.$or = [{ orderNumber: new RegExp(escapeRegex(q), 'i') }, { email: new RegExp(escapeRegex(q), 'i') }];
  const orders = await Order.find(f).sort({ createdAt: -1 }).limit(300).populate('user', 'name');
  res.render('admin/orders', { title: 'Orders', orders, f: { status, q } });
});

router.get('/orders/:id', idOk, async (req, res, next) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email').populate('items.seller', 'name seller.storeName');
  if (!order) return next();
  res.render('admin/order', { title: `Order ${order.orderNumber}`, order, stripeOn: !!stripe });
});

router.post('/orders/:id/status', idOk, async (req, res) => {
  const allowed = ['paid', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (allowed.includes(req.body.status)) await Order.updateOne({ _id: req.params.id }, { status: req.body.status, notes: String(req.body.notes || '').slice(0, 1000) });
  req.flash('success', 'Order updated.');
  back(req, res, '/admin/orders');
});

router.post('/orders/:id/refund', idOk, async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !order.payment.paymentIntentId || !stripe) {
    req.flash('error', 'This order has no Stripe payment to refund.');
  } else {
    const amount = req.body.amount ? Math.round(parseFloat(req.body.amount) * 100) : undefined;
    try {
      await stripe.refunds.create({ payment_intent: order.payment.paymentIntentId, ...(amount ? { amount } : {}) });
      if (!amount || amount >= order.totalCents) { order.status = 'refunded'; order.payment.status = 'refunded'; }
      else order.notes = `${order.notes || ''}\nPartial refund ${amount / 100} USD on ${new Date().toISOString().slice(0, 10)}`.trim();
      await order.save();
      req.flash('success', 'Refund issued through Stripe.');
    } catch (e) {
      req.flash('error', 'Stripe refund failed: ' + e.message);
    }
  }
  back(req, res, '/admin/orders');
});

/* ── Seller payouts (balances owed after commission) ─────── */
router.get('/payouts', async (req, res) => {
  const rows = await Order.aggregate([
    { $match: { status: { $in: PAID } } },
    { $unwind: '$items' },
    { $group: { _id: '$items.seller', gross: { $sum: { $multiply: ['$items.priceCents', '$items.qty'] } }, units: { $sum: '$items.qty' } } },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
    { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
    { $sort: { gross: -1 } },
  ]);
  const data = rows.map((r) => {
    const commission = Math.round(r.gross * site.commissionPercent / 100);
    return { name: r.u ? (r.u.seller && r.u.seller.storeName) || r.u.name : 'Deleted user', email: r.u && r.u.email, gross: r.gross, units: r.units, commission, net: r.gross - commission };
  });
  res.render('admin/payouts', { title: 'Seller payouts', rows: data });
});

/* ── Reviews & messages ──────────────────────────────────── */
router.get('/reviews', async (req, res) => {
  const reviews = await Review.find().sort({ createdAt: -1 }).limit(200).populate('product', 'title slug');
  res.render('admin/reviews', { title: 'Reviews', reviews });
});

router.post('/reviews/:id/toggle', idOk, async (req, res) => {
  const r = await Review.findById(req.params.id);
  if (r) { r.status = r.status === 'visible' ? 'hidden' : 'visible'; await r.save(); await recomputeRating(r.product); }
  back(req, res, '/admin/reviews');
});

router.get('/messages', async (req, res) => {
  const messages = await Message.find().sort({ status: 1, createdAt: -1 }).limit(200);
  res.render('admin/messages', { title: 'Customer messages', messages });
});

router.post('/messages/:id/resolve', idOk, async (req, res) => {
  await Message.updateOne({ _id: req.params.id }, { status: 'resolved' });
  back(req, res, '/admin/messages');
});

module.exports = router;
