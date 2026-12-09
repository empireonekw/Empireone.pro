const express = require('express');
const rateLimit = require('express-rate-limit');
const site = require('../config/site');
const Message = require('../models/Message');
const Product = require('../models/Product');

const router = express.Router();

const pages = {
  about: 'About us',
  'shipping-policy': 'Shipping policy',
  'return-policy': 'Returns & refunds',
  'privacy-policy': 'Privacy policy',
  terms: 'Terms of service',
  faq: 'Frequently asked questions',
  accessibility: 'Accessibility statement',
  'seller-agreement': 'Seller agreement',
  'product-safety': 'Product safety & ingredient standards',
};

for (const [slug, title] of Object.entries(pages)) {
  router.get('/' + slug, (req, res) => res.render('pages/' + slug, { title, page: slug }));
}

router.get('/contact', (req, res) => res.render('pages/contact', { title: 'Contact us', page: 'contact', sent: req.query.sent === '1', error: null, form: {} }));

router.post('/contact', rateLimit({ windowMs: 60 * 60 * 1000, limit: 10 }), async (req, res) => {
  const form = {
    name: String(req.body.name || '').trim(), email: String(req.body.email || '').trim(),
    orderNumber: String(req.body.orderNumber || '').trim(), topic: String(req.body.topic || '').trim(), body: String(req.body.body || '').trim(),
  };
  if (req.body.website) return res.redirect('/contact?sent=1'); // honeypot
  if (form.name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) || form.body.length < 10) {
    return res.status(400).render('pages/contact', { title: 'Contact us', page: 'contact', sent: false, error: 'Please enter your name, a valid email and a message (10+ characters).', form });
  }
  await Message.create(form);
  res.redirect('/contact?sent=1');
});

router.get('/robots.txt', (req, res) =>
  res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /seller\nDisallow: /account\nDisallow: /cart\nDisallow: /checkout\nSitemap: ${site.url}/sitemap.xml\n`));

router.get('/sitemap.xml', async (req, res) => {
  const products = await Product.find({ status: 'active' }, 'slug updatedAt').lean();
  const urls = ['', '/shop', '/about', '/contact', '/faq', ...Object.keys(pages).map((p) => '/' + p), ...site.categories.map((c) => '/shop?category=' + encodeURIComponent(c))]
    .map((u) => `<url><loc>${site.url}${u.replace(/&/g, '&amp;')}</loc></url>`)
    .concat(products.map((p) => `<url><loc>${site.url}/product/${p.slug}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod></url>`));
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...new Set(urls)].join('')}</urlset>`);
});

module.exports = router;
