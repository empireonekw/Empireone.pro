# EmpireOne.pro — Serums & Cosmetics Marketplace

Multi-vendor beauty store with **buyer**, **seller** and **admin** panels, **Stripe** checkout, **MongoDB**, and light/dark mode.
Built to meet the website checks Walmart Marketplace reviewers look for.

## Quick start

```bash
npm install
cp .env.example .env        # then fill in values (see below)
npm run seed                # creates admin + demo data (skip if MONGODB_URI is empty — it auto-seeds)
npm run dev                 # http://localhost:3000
```

### MongoDB (Compass)
Paste your Compass connection string into `.env`:
```
MONGODB_URI=mongodb://127.0.0.1:27017/empireone
```
Leave it **empty** to run on a temporary in-memory DB (dev only; wiped on restart, auto-seeded).

### Stripe
1. Dashboard → Developers → API keys → put `sk_test_…` in `STRIPE_SECRET_KEY`.
2. Webhook (required for reliable order confirmation): endpoint `{BASE_URL}/webhook/stripe`, events
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `charge.refunded`.
   Locally: `stripe listen --forward-to localhost:3000/webhook/stripe` and copy the `whsec_…` into `STRIPE_WEBHOOK_SECRET`.
3. Test card: `4242 4242 4242 4242`, any future date, any CVC.
4. Optional: enable Stripe Tax and set `STRIPE_AUTOMATIC_TAX=true`.

### Logins (after seeding)
| Role   | Email                         | Password                    |
|--------|-------------------------------|-----------------------------|
| Admin  | `ADMIN_EMAIL` from .env       | `ADMIN_PASSWORD` from .env  |
| Seller | seller@demo.empireone.pro     | DemoSeller123               |
| Buyer  | buyer@demo.empireone.pro      | DemoBuyer123                |

Set `SEED_DEMO_DATA=false` for production so no demo accounts/products are created.

## Features
- **Storefront:** home, category/search/filter/sort, product pages (gallery, INCI, directions, warnings, specs, JSON-LD), cart, free-shipping meter.
- **Payments:** Stripe Checkout (cards, Apple Pay, Google Pay, Link), US address + phone collection, webhook fulfilment, refunds from admin.
- **Buyer:** account, order history, per-item tracking, verified-purchase reviews, password change, seller application.
- **Seller center:** dashboard (sales, earnings after commission, low stock), product CRUD with image upload, GTIN validation, drug-claim blocker, order fulfilment with carrier + tracking.
- **Admin panel:** revenue KPIs + 14-day chart, order management + Stripe refunds, catalog moderation (approve/reject/feature), user & seller approvals, suspend users, seller payout balances, review moderation, contact inbox.
- **Compliance pages:** About, Contact, FAQ, Shipping, Returns, Privacy (CCPA/“Do Not Sell”), Terms, Product Safety (FDA/MoCRA), Accessibility (WCAG 2.1 AA), Seller Agreement, sitemap.xml, robots.txt.
- **Security:** Helmet CSP, CSRF tokens, bcrypt, rate-limited auth, session regeneration, server-side price recalculation.

## Walmart Marketplace approval checklist
Walmart reviews your **business**, not just the site — but the site must back up your application:
- [ ] Real **legal business name, US address, phone, email** in `.env` — must match your Seller Center application and W-9/EIN exactly.
- [ ] Live on your **own domain with HTTPS** (EmpireOne.pro), `NODE_ENV=production`, `SEED_DEMO_DATA=false`.
- [ ] **Real products** with real photos (white background, ≥1500×1500), real descriptions, and **GS1-issued UPC/GTINs** (demo items have none).
- [ ] Policies reviewed by you (and ideally a lawyer) — they're solid templates, not legal advice.
- [ ] Working checkout: place and refund at least one real order.
- [ ] No drug claims, no fake reviews, no “FDA approved” language.
- [ ] Marketplace history: Walmart prefers sellers with existing e-commerce sales — keep order records.

## Deploy
Any Node 18+ host (Render, Railway, Fly.io, a VPS). Use MongoDB Atlas, set all `.env` vars, `BASE_URL=https://empireone.pro`, `NODE_ENV=production`, and point the Stripe webhook to the live URL. Uploaded images are stored in `public/uploads/` — on hosts with ephemeral disks, use a persistent volume or switch to S3/Cloudinary.

## Demo catalog & photos
- 45 demo products (5 per category) live in `data/catalog.js`, under the house brands **EmpireOne Lab / Color / Body**.
- Photos are hotlinked from **Unsplash** (free for commercial use under the Unsplash License). Shots showing other companies' brand labels were excluded.
- Refresh the demo catalog in your database (keeps your own products): `npm run seed:reset`
- For Walmart: replace demo items with **your real products, your own photos, and GS1 UPCs** — Walmart checks that listings match what you actually sell.
