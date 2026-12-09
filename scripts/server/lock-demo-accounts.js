/* Gives the demo seller and demo buyer accounts (created by seed.js with passwords printed in the code) a long random
   password nobody knows, so nobody can sign in with them on the live site. Their demo products stay visible.
   Run by scripts/server/setup.sh after seeding; safe to re-run.   node scripts/server/lock-demo-accounts.js */
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const crypto = require('crypto');
const mongoose = require('mongoose');
const { connectDB } = require('../../config/db');
const User = require('../../models/User');

const DEMO_EMAILS = ['seller@demo.empireone.pro', 'buyer@demo.empireone.pro'];

connectDB()
  .then(async () => {
    for (const email of DEMO_EMAILS) {
      const hash = await User.hash(crypto.randomBytes(32).toString('hex'));
      const { matchedCount } = await User.updateOne({ email }, { $set: { passwordHash: hash } });
      if (matchedCount) console.log(`✓ Demo account locked: ${email}`);
    }
    await mongoose.disconnect();
  })
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
