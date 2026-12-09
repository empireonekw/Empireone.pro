/* Seeds the first admin account (+ optional demo seller, buyer and catalog).
   npm run seed           → safe to re-run; existing records are left untouched
   npm run seed:reset     → replaces the DEMO catalog (SKUs EO-####) with the latest one; your own products are kept */
require('dotenv').config();
const User = require('./models/User');
const Product = require('./models/Product');
const { slugify } = require('./utils/helpers');
const { products: catalog } = require('./data/catalog');

const DEMO_SKU = /^EO-\d{4}$/;

async function run({ quiet = true, resetCatalog = false } = {}) {
  const log = (...a) => !quiet && console.log(...a);
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@empireone.pro').toLowerCase();
  const adminPw = process.env.ADMIN_PASSWORD || 'ChangeMe-Admin-2026!';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({ name: 'EmpireOne Admin', email: adminEmail, role: 'admin', passwordHash: await User.hash(adminPw) });
    log(`✓ Admin created: ${adminEmail}  (password from ADMIN_PASSWORD in .env)`);
  } else log(`• Admin already exists: ${adminEmail}`);

  if (process.env.SEED_DEMO_DATA === 'false') return log('• SEED_DEMO_DATA=false — skipping demo data');

  let seller = await User.findOne({ email: 'seller@demo.empireone.pro' });
  if (!seller) {
    seller = await User.create({
      name: 'Demo Seller', email: 'seller@demo.empireone.pro', role: 'seller', passwordHash: await User.hash('DemoSeller123'),
      seller: { status: 'approved', storeName: 'EmpireOne Color Studio', legalName: 'Demo Seller LLC', phone: '+1 000 000 0000', appliedAt: new Date(), decidedAt: new Date() },
    });
    log('✓ Demo seller: seller@demo.empireone.pro / DemoSeller123');
  }
  if (!(await User.exists({ email: 'buyer@demo.empireone.pro' }))) {
    await User.create({ name: 'Demo Buyer', email: 'buyer@demo.empireone.pro', passwordHash: await User.hash('DemoBuyer123') });
    log('✓ Demo buyer:  buyer@demo.empireone.pro / DemoBuyer123');
  }

  if (resetCatalog) {
    const { deletedCount } = await Product.deleteMany({ sku: DEMO_SKU });
    log(`✓ Removed ${deletedCount} old demo products`);
  } else if (await Product.exists({ sku: DEMO_SKU })) {
    return log('• Demo products already present (run `npm run seed:reset` to refresh them)');
  }

  const docs = catalog.map((p) => ({
    ...p,
    slug: slugify(`${p.brand} ${p.title}`),
    // Makeup & lip products belong to the demo seller (shows multi-vendor); the rest to the house store (admin).
    seller: ['Makeup', 'Lip Care'].includes(p.category) ? seller._id : admin._id,
    gtin: '',
    countryOfOrigin: 'United States',
    status: 'active',
    sales: Math.floor(Math.random() * 60),
  }));
  await Product.insertMany(docs);
  log(`✓ Seeded ${docs.length} demo products`);
}

module.exports = { run };

if (require.main === module) {
  const { connectDB } = require('./config/db');
  connectDB()
    .then(() => run({ quiet: false, resetCatalog: process.argv.includes('--reset-catalog') }))
    .then(() => { console.log('Seed complete.'); process.exit(0); })
    .catch((e) => { console.error(e); process.exit(1); });
}
