const key = process.env.STRIPE_SECRET_KEY;
const stripe = key ? require('stripe')(key) : null;
if (!stripe) console.warn('⚠  STRIPE_SECRET_KEY not set — checkout is disabled until you add your Stripe keys to .env');
module.exports = stripe;
