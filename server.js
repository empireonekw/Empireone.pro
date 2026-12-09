require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');

const site = require('./config/site');
const { connectDB } = require('./config/db');
const { locals, csrf } = require('./middleware/core');
const { productSVG } = require('./utils/productArt');
const { stripeWebhook } = require('./routes/checkout');

const isProd = process.env.NODE_ENV === 'production';

(async () => {
  const { inMemory } = await connectDB();
  if (inMemory || process.argv.includes('--seed')) await require('./seed').run({ quiet: false });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        formAction: ["'self'", 'https://checkout.stripe.com'],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: isProd ? [] : null,
      },
    },
  }));
  app.use(compression());
  app.use(morgan(isProd ? 'combined' : 'dev'));

  // Stripe webhooks need the raw body — mount before body parsers.
  app.post('/webhook/stripe', express.raw({ type: 'application/json' }), stripeWebhook);

  app.use(express.urlencoded({ extended: false, limit: '200kb' }));
  app.use(express.json({ limit: '200kb' }));
  app.use(express.static(path.join(__dirname, 'public'), { maxAge: isProd ? '7d' : 0 }));
  app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three'), { maxAge: isProd ? '30d' : 0 }));

  // Generated packshot art for products without uploaded photos.
  app.get('/img/product.svg', (req, res) => {
    res.type('image/svg+xml').set('Cache-Control', 'public, max-age=604800').send(productSVG(req.query));
  });

  app.use(session({
    name: 'eo.sid',
    secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ client: mongoose.connection.getClient(), collectionName: 'sessions', ttl: 60 * 60 * 24 * 14 }),
    cookie: { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 1000 * 60 * 60 * 24 * 14 },
  }));

  app.use(locals);
  app.use(csrf);

  app.use(require('./routes/pages'));
  app.use(require('./routes/auth'));
  app.use(require('./routes/shop'));
  app.use(require('./routes/cart'));
  app.use(require('./routes/checkout').router);
  app.use('/account', require('./routes/account'));
  app.use('/seller', require('./routes/seller'));
  app.use('/admin', require('./routes/admin'));

  app.use((req, res) => res.status(404).render('error', { title: 'Page not found', message: "We couldn't find that page. It may have moved or no longer exists." }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    const status = err.status || 500;
    const message = status === 500 ? 'Something went wrong on our side. Please try again in a moment.' : err.message;
    if (res.headersSent) return;
    res.status(status).render('error', { title: status === 413 ? 'File too large' : 'Error', message });
  });

  const port = Number(process.env.PORT) || 3000;
  const ready = () => console.log(`✓ ${site.name} running at ${site.url}  (port ${port})`);
  // HOST=127.0.0.1 on the server (ecosystem.config.cjs): only nginx reaches the app, never the internet directly.
  if (process.env.HOST) app.listen(port, process.env.HOST, ready);
  else app.listen(port, ready);
})().catch((err) => {
  console.error('✗ Failed to start:', err.message);
  process.exit(1);
});
