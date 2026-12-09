const express = require('express');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { safeNext } = require('../utils/helpers');

const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function login(req, user, cb) {
  const cart = req.session.cart;
  req.session.regenerate((err) => {
    if (err) return cb(err);
    req.session.userId = String(user._id);
    req.session.cart = cart || [];
    req.session.save(cb);
  });
}

router.get('/login', (req, res) => {
  if (req.user) return res.redirect('/account');
  res.render('auth/login', { title: 'Sign in', next: safeNext(req.query.next) || '', error: null, email: '' });
});

router.post('/login', limiter, async (req, res, next) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  const user = await User.findOne({ email });
  const ok = user && (await user.checkPassword(String(req.body.password || '')));
  const nextUrl = safeNext(req.body.next);
  if (!ok) return res.status(401).render('auth/login', { title: 'Sign in', next: nextUrl || '', error: 'Incorrect email or password.', email });
  if (user.status !== 'active') return res.status(403).render('auth/login', { title: 'Sign in', next: nextUrl || '', error: 'This account is suspended. Please contact support.', email });
  login(req, user, (err) => {
    if (err) return next(err);
    res.redirect(nextUrl || (user.role === 'admin' ? '/admin' : user.role === 'seller' ? '/seller' : '/account'));
  });
});

router.get('/register', (req, res) => {
  if (req.user) return res.redirect('/account');
  res.render('auth/register', { title: 'Create account', next: safeNext(req.query.next) || '', error: null, form: { seller: req.query.seller === '1' } });
});

router.post('/register', limiter, async (req, res, next) => {
  const form = {
    name: String(req.body.name || '').trim(),
    email: String(req.body.email || '').toLowerCase().trim(),
    marketing: req.body.marketing === 'on',
  };
  const pw = String(req.body.password || '');
  const nextUrl = safeNext(req.body.next) || '';
  const fail = (error) => res.status(400).render('auth/register', { title: 'Create account', next: nextUrl, error, form });

  if (form.name.length < 2) return fail('Please enter your full name.');
  if (!EMAIL_RX.test(form.email)) return fail('Please enter a valid email address.');
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return fail('Password must be at least 8 characters and include a letter and a number.');
  if (req.body.terms !== 'on') return fail('Please accept the Terms of Service and Privacy Policy.');
  if (await User.exists({ email: form.email })) return fail('An account with this email already exists. Try signing in.');

  const user = await User.create({ name: form.name, email: form.email, passwordHash: await User.hash(pw), marketingOptIn: form.marketing });
  login(req, user, (err) => {
    if (err) return next(err);
    req.flash('success', `Welcome to EmpireOne, ${user.name.split(' ')[0]}!`);
    res.redirect(nextUrl || '/account');
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('eo.sid');
    res.redirect('/');
  });
});

module.exports = router;
