const crypto = require('crypto');
const site = require('../config/site');
const User = require('../models/User');
const h = require('../utils/helpers');

// Per-request locals: current user, cart count, CSRF token, flash messages, helpers for views.
async function locals(req, res, next) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  Object.assign(res.locals, {
    csrfToken: req.session.csrf,
    site,
    money: h.money,
    fmtDate: h.fmtDate,
    path: req.path,
    url: req.originalUrl,
    query: req.query,
    title: '',
    description: `${site.name} — ${site.tagline}. Shop dermatologist-inspired serums, moisturizers and cosmetics with fast US shipping and ${site.returnDays}-day returns.`,
    user: null,
  });

  if (req.session.userId) {
    const u = await User.findById(req.session.userId).lean();
    if (u && u.status === 'active') {
      req.user = u;
      res.locals.user = u;
    } else {
      delete req.session.userId;
    }
  }

  const cart = req.session.cart || [];
  res.locals.cartCount = cart.reduce((a, i) => a + i.qty, 0);
  res.locals.flash = req.session.flash || [];
  delete req.session.flash;
  req.flash = (type, msg) => {
    (req.session.flash ||= []).push({ type, msg });
  };
  next();
}

function csrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const token = (req.body && req.body._csrf) || req.query._csrf || req.get('x-csrf-token') || '';
  const expected = req.session.csrf || '';
  const ok = token.length === expected.length && expected.length > 0 &&
    crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
  if (!ok) return res.status(403).render('error', { title: 'Session expired', message: 'Your session expired or the form was invalid. Please go back, refresh the page and try again.' });
  next();
}

const requireAuth = (req, res, next) =>
  req.user ? next() : res.redirect('/login?next=' + encodeURIComponent(req.originalUrl));

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.redirect('/login?next=' + encodeURIComponent(req.originalUrl));
  if (!roles.includes(req.user.role)) {
    return res.status(403).render('error', { title: 'Access denied', message: 'You do not have permission to view this page.' });
  }
  next();
};

module.exports = { locals, csrf, requireAuth, requireRole };
