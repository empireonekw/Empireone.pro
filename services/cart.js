const Product = require('../models/Product');
const { cartTotals } = require('../utils/helpers');

// Re-reads every cart line from the database so prices/stock can never be tampered with client-side.
async function hydrateCart(req) {
  const raw = req.session.cart || [];
  const ids = raw.map((i) => i.productId);
  const products = await Product.find({ _id: { $in: ids }, status: 'active' });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = [];
  const notices = [];
  for (const line of raw) {
    const p = byId.get(String(line.productId));
    if (!p) { notices.push('An item in your cart is no longer available and was removed.'); continue; }
    let qty = Math.min(line.qty, p.stock, 10);
    if (qty <= 0) { notices.push(`${p.title} is out of stock and was removed.`); continue; }
    if (qty !== line.qty) notices.push(`Quantity for ${p.title} was adjusted to ${qty} (available stock).`);
    items.push({ product: p, qty, lineCents: p.priceCents * qty });
  }
  req.session.cart = items.map((i) => ({ productId: String(i.product._id), qty: i.qty }));
  const subtotal = items.reduce((a, i) => a + i.lineCents, 0);
  return { items, notices, ...cartTotals(subtotal) };
}

module.exports = { hydrateCart };
