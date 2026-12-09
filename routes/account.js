const express = require('express');
const User = require('../models/User');
const Order = require('../models/Order');
const { requireAuth } = require('../middleware/core');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const orders = await Order.find({ user: req.user._id, status: { $ne: 'pending' } }).sort({ createdAt: -1 }).limit(50);
  res.render('account/index', { title: 'My account', orders });
});

router.get('/orders/:num', async (req, res, next) => {
  const order = await Order.findOne({ orderNumber: req.params.num, user: req.user._id });
  if (!order) return next();
  res.render('account/order', { title: `Order ${order.orderNumber}`, order });
});

router.post('/profile', async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  if (name.length >= 2) await User.updateOne({ _id: req.user._id }, { name, marketingOptIn: req.body.marketing === 'on' });
  req.flash('success', 'Profile updated.');
  res.redirect('/account#profile');
});

router.post('/password', async (req, res) => {
  const user = await User.findById(req.user._id);
  const pw = String(req.body.newPassword || '');
  if (!(await user.checkPassword(String(req.body.currentPassword || '')))) req.flash('error', 'Current password is incorrect.');
  else if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) req.flash('error', 'New password must be 8+ characters with a letter and a number.');
  else {
    user.passwordHash = await User.hash(pw);
    await user.save();
    req.flash('success', 'Password changed.');
  }
  res.redirect('/account#security');
});

router.get('/sell', (req, res) => {
  if (req.user.role !== 'buyer') return res.redirect('/seller');
  res.render('account/sell', { title: 'Sell on EmpireOne', error: null });
});

router.post('/sell', async (req, res) => {
  if (req.user.role !== 'buyer') return res.redirect('/seller');
  const s = {
    storeName: String(req.body.storeName || '').trim(),
    legalName: String(req.body.legalName || '').trim(),
    phone: String(req.body.phone || '').trim(),
    website: String(req.body.website || '').trim(),
    bio: String(req.body.bio || '').trim(),
  };
  if (s.storeName.length < 2 || s.legalName.length < 2 || s.phone.length < 7 || req.body.agree !== 'on') {
    return res.status(400).render('account/sell', { title: 'Sell on EmpireOne', error: 'Please complete all required fields and accept the Seller Agreement.' });
  }
  await User.updateOne({ _id: req.user._id }, { seller: { ...s, status: 'pending', appliedAt: new Date() } });
  req.flash('success', 'Application submitted! Our team reviews new sellers within 1–2 business days.');
  res.redirect('/account');
});

module.exports = router;
