const express = require('express');
const site = require('../config/site');
const stripe = require('../utils/stripe');
const Order = require('../models/Order');
const { requireAuth } = require('../middleware/core');
const { hydrateCart } = require('../services/cart');
const { fulfillFromSession } = require('../services/orders');
const { orderNumber } = require('../utils/helpers');

const router = express.Router();
const absUrl = (u) => (u && /^https:\/\//.test(u) ? u : u && site.url.startsWith('https') ? site.url + u : null);

router.post('/checkout', requireAuth, async (req, res) => {
  if (!stripe) {
    req.flash('error', 'Payments are not configured yet. Add STRIPE_SECRET_KEY to your .env file.');
    return res.redirect('/cart');
  }
  const cart = await hydrateCart(req);
  if (!cart.items.length) return res.redirect('/cart');
  if (cart.notices.length) {
    cart.notices.forEach((n) => req.flash('info', n));
    return res.redirect('/cart');
  }

  const order = await Order.create({
    orderNumber: orderNumber(),
    user: req.user._id,
    email: req.user.email,
    items: cart.items.map(({ product: p, qty }) => ({
      product: p._id, seller: p.seller, title: p.title, brand: p.brand, sku: p.sku, image: p.image, priceCents: p.priceCents, qty,
    })),
    subtotalCents: cart.subtotalCents,
    shippingCents: cart.shippingCents,
    totalCents: cart.totalCents,
  });

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: req.user.email,
    client_reference_id: String(order._id),
    metadata: { orderId: String(order._id), orderNumber: order.orderNumber },
    payment_intent_data: { metadata: { orderId: String(order._id), orderNumber: order.orderNumber } },
    line_items: cart.items.map(({ product: p, qty }) => {
      const img = absUrl(p.image);
      return {
        quantity: qty,
        price_data: {
          currency: site.currency,
          unit_amount: p.priceCents,
          tax_behavior: 'exclusive',
          product_data: { name: p.title, description: p.size ? `${p.brand} · ${p.size}` : p.brand, ...(img ? { images: [img] } : {}), metadata: { productId: String(p._id), sku: p.sku } },
        },
      };
    }),
    shipping_address_collection: { allowed_countries: ['US'] },
    shipping_options: [{
      shipping_rate_data: {
        type: 'fixed_amount',
        display_name: cart.shippingCents ? 'Standard shipping' : 'Free standard shipping',
        fixed_amount: { amount: cart.shippingCents, currency: site.currency },
        tax_behavior: 'exclusive',
        delivery_estimate: { minimum: { unit: 'business_day', value: 3 }, maximum: { unit: 'business_day', value: 7 } },
      },
    }],
    phone_number_collection: { enabled: true },
    automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX === 'true' },
    success_url: `${site.url}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site.url}/cart?canceled=1`,
  });

  order.payment.sessionId = session.id;
  await order.save();
  res.redirect(303, session.url);
});

router.get('/checkout/success', requireAuth, async (req, res) => {
  if (!stripe || !req.query.session_id) return res.redirect('/account');
  const session = await stripe.checkout.sessions.retrieve(String(req.query.session_id));
  const order = await fulfillFromSession(session);
  if (!order || String(order.user) !== String(req.user._id)) return res.redirect('/account');
  req.session.cart = [];
  res.locals.cartCount = 0;
  res.render('shop/success', { title: 'Order confirmed', order });
});

// Stripe → us. Configure endpoint {BASE_URL}/webhook/stripe in the Stripe dashboard.
async function stripeWebhook(req, res) {
  if (!stripe) return res.status(400).send('Stripe not configured');
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET || '');
  } catch (err) {
    console.error('Stripe webhook signature failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }
  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await fulfillFromSession(event.data.object);
        break;
      case 'checkout.session.expired':
        await Order.updateOne({ 'payment.sessionId': event.data.object.id, status: 'pending' }, { $set: { status: 'cancelled', 'payment.status': 'expired' } });
        break;
      case 'charge.refunded': {
        const ch = event.data.object;
        if (ch.refunded) await Order.updateOne({ 'payment.paymentIntentId': ch.payment_intent }, { $set: { status: 'refunded', 'payment.status': 'refunded' } });
        break;
      }
      default:
        break;
    }
    res.json({ received: true });
  } catch (err) {
    console.error('Webhook handler error:', err);
    res.status(500).end();
  }
}

module.exports = { router, stripeWebhook };
