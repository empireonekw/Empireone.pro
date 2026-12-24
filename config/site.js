require('dotenv').config();

const env = (k, d = '') => (process.env[k] !== undefined && process.env[k] !== '' ? process.env[k] : d);

const site = {
  name: env('SITE_NAME', 'EmpireOne'),
  domain: env('SITE_DOMAIN', 'EmpireOne.pro'),
  url: env('BASE_URL', `http://localhost:${env('PORT', 3000)}`).replace(/\/$/, ''),
  tagline: 'Clinical-grade serums & clean cosmetics',
  legalName: env('BUSINESS_LEGAL_NAME', 'EMPIRE ONE INNOVATIONS LLC'),
  address: env('BUSINESS_ADDRESS', '8206 Louisiana Blvd NE, Ste A #11335, Albuquerque, NM 87113, United States'),
  phone: env('BUSINESS_PHONE', '+1 505 575 3870'),
  whatsapp: env('BUSINESS_WHATSAPP', '+1 505 575 3870'),
  email: env('SUPPORT_EMAIL', 'adminn@empireone.pro'),
  hours: env('SUPPORT_HOURS', 'Mon–Fri, 9:00 AM – 6:00 PM ET'),
  governingState: env('BUSINESS_STATE', 'New Mexico'),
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
// Address split for multi-line display, e.g. "8206 Louisiana Blvd NE, Ste A #11335" / "Albuquerque, NM 87113" / "United States".
(function () {
  const parts = site.address.split(',').map((x) => x.trim()).filter(Boolean);
  const country = parts.length > 3 && /united states|usa/i.test(parts[parts.length - 1]) ? parts.pop() : '';
  const cityStateZip = parts.length >= 3 ? parts.splice(-2).join(', ') : '';
  site.addressLines = [parts.join(', '), cityStateZip, country].filter(Boolean);
  const m = cityStateZip.match(/^(.*),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/);
  site.postal = { streetAddress: parts.join(', '), addressLocality: m ? m[1] : '', addressRegion: m ? m[2] : '', postalCode: m ? m[3] : '', addressCountry: 'US' };
})();

module.exports = site;
