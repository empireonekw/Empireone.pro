const site = require('../config/site');

const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = (cents) => fmt.format((Number(cents) || 0) / 100);
const toCents = (v) => Math.round(parseFloat(String(v).replace(/[^0-9.]/g, '')) * 100) || 0;

const slugify = (s) =>
  String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GS1 check-digit validation for GTIN-8/12/13/14 (UPC/EAN). Walmart requires a valid GTIN.
function isValidGTIN(code) {
  const s = String(code || '').trim();
  if (!/^\d{8}$|^\d{12,14}$/.test(s)) return false;
  const digits = s.split('').map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

function cartTotals(subtotalCents) {
  const shippingCents = subtotalCents === 0 || subtotalCents >= site.freeShippingThresholdCents ? 0 : site.flatShippingCents;
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}

const safeNext = (n) => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : null);

const orderNumber = () =>
  'EO-' + Date.now().toString(36).toUpperCase().slice(-6) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—');

module.exports = { money, toCents, slugify, escapeRegex, isValidGTIN, cartTotals, safeNext, orderNumber, fmtDate };
