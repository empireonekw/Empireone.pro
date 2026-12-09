const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const { hydrateCart } = require('../services/cart');
const { safeNext } = require('../utils/helpers');

const router = express.Router();
const validId = (id) => mongoose.isValidObjectId(id);

router.get('/cart', async (req, res) => {
  const cart = await hydrateCart(req);
  res.locals.cartCount = cart.items.reduce((a, i) => a + i.qty, 0);
  res.render('shop/cart', { title: 'Your cart', cart, canceled: req.query.canceled === '1' });
});

router.post('/cart/add', async (req, res) => {
  const { productId } = req.body;
  const qty = Math.max(1, Math.min(10, parseInt(req.body.qty, 10) || 1));
  if (!validId(productId)) return res.redirect('/shop');
  const p = await Product.findOne({ _id: productId, status: 'active' });
  if (!p || p.stock < 1) {
    req.flash('error', 'Sorry, that item is out of stock.');
    return res.redirect(p ? `/product/${p.slug}` : '/shop');
  }
  const cart = req.session.cart || [];
  const line = cart.find((i) => i.productId === String(p._id));
  if (line) line.qty = Math.min(line.qty + qty, p.stock, 10);
  else cart.push({ productId: String(p._id), qty: Math.min(qty, p.stock) });
  req.session.cart = cart;
  req.flash('success', `Added “${p.title}” to your cart.`);
  res.redirect(req.body.buyNow ? '/cart' : safeNext(req.body.back) || `/product/${p.slug}`);
});

router.post('/cart/update', (req, res) => {
  const qty = parseInt(req.body.qty, 10);
  const cart = req.session.cart || [];
  const line = cart.find((i) => i.productId === req.body.productId);
  if (line) {
    if (!qty || qty < 1) req.session.cart = cart.filter((i) => i !== line);
    else line.qty = Math.min(qty, 10);
  }
  res.redirect('/cart');
});

router.post('/cart/remove', (req, res) => {
  req.session.cart = (req.session.cart || []).filter((i) => i.productId !== req.body.productId);
  res.redirect('/cart');
});

module.exports = router;
