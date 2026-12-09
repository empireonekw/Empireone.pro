const Order = require('../models/Order');
const Product = require('../models/Product');

// Idempotently marks an order paid from a Stripe Checkout Session (called by webhook AND success page).
async function fulfillFromSession(session) {
  const orderId = session.metadata && session.metadata.orderId;
  if (!orderId || session.payment_status !== 'paid') return null;

  const sd = (session.collected_information && session.collected_information.shipping_details) || session.shipping_details || {};
  const a = sd.address || {};
  const order = await Order.findOneAndUpdate(
    { _id: orderId, status: 'pending' },
    {
      $set: {
        status: 'paid',
        paidAt: new Date(),
        'payment.status': 'paid',
        'payment.paymentIntentId': typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent && session.payment_intent.id,
        taxCents: (session.total_details && session.total_details.amount_tax) || 0,
        shippingCents: (session.total_details && session.total_details.amount_shipping) ?? undefined,
        totalCents: session.amount_total,
        shippingAddress: {
          name: sd.name, line1: a.line1, line2: a.line2, city: a.city, state: a.state, postalCode: a.postal_code, country: a.country,
          phone: session.customer_details && session.customer_details.phone,
        },
      },
    },
    { new: true }
  );

  if (order) {
    await Promise.all(order.items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: -i.qty, sales: i.qty } })));
    await Product.updateMany({ stock: { $lt: 0 } }, { $set: { stock: 0 } });
    return order;
  }
  return Order.findById(orderId);
}

// Derive the order status from per-item fulfillment (multi-seller orders).
function rollupStatus(order) {
  if (['cancelled', 'refunded', 'pending'].includes(order.status)) return order.status;
  const st = order.items.map((i) => i.fulfillment.status);
  if (st.every((s) => s === 'delivered')) return 'delivered';
  if (st.every((s) => s !== 'unfulfilled')) return 'shipped';
  if (st.some((s) => s !== 'unfulfilled')) return 'processing';
  return order.status;
}

module.exports = { fulfillFromSession, rollupStatus };
