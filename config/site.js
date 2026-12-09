require('dotenv').config();

const env = (k, d = '') => (process.env[k] !== undefined && process.env[k] !== '' ? process.env[k] : d);

module.exports = {
  name: env('SITE_NAME', 'EmpireOne'),
  domain: env('SITE_DOMAIN', 'EmpireOne.pro'),
  url: env('BASE_URL', `http://localhost:${env('PORT', 3000)}`).replace(/\/$/, ''),
  tagline: 'Clinical-grade serums & clean cosmetics',
  legalName: env('BUSINESS_LEGAL_NAME', 'EmpireOne LLC'),
  address: env('BUSINESS_ADDRESS', '[Your registered US business address]'),
  phone: env('BUSINESS_PHONE', '[Your support phone]'),
  email: env('SUPPORT_EMAIL', 'support@empireone.pro'),
  hours: env('SUPPORT_HOURS', 'Mon–Fri, 9:00 AM – 6:00 PM ET'),
  currency: 'usd',
  freeShippingThresholdCents: Number(env('FREE_SHIPPING_THRESHOLD_CENTS', 3500)),
  flatShippingCents: Number(env('FLAT_SHIPPING_CENTS', 599)),
  commissionPercent: Number(env('PLATFORM_COMMISSION_PERCENT', 10)),
  returnDays: Number(env('RETURN_WINDOW_DAYS', 30)),
  handlingTime: env('HANDLING_TIME', '1–2 business days'),
  transitTime: '3–7 business days',
  policiesUpdated: 'December 9, 2026',
  categories: ['Serums', 'Moisturizers', 'Cleansers', 'Toners & Essences', 'Eye Care', 'Masks', 'Makeup', 'Lip Care', 'Body Care'],
  skinTypes: ['All', 'Dry', 'Oily', 'Combination', 'Sensitive', 'Normal'],
};
