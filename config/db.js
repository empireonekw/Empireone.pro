const mongoose = require('mongoose');

let memServer = null;

async function connectDB() {
  let uri = process.env.MONGODB_URI;
  let inMemory = false;

  if (!uri) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGODB_URI is required in production. Add it to your .env file.');
    }
    let MongoMemoryServer;
    try {
      ({ MongoMemoryServer } = require('mongodb-memory-server'));
    } catch {
      throw new Error('MONGODB_URI is empty. Paste your MongoDB Compass connection string into .env (e.g. mongodb://127.0.0.1:27017/empireone).');
    }
    memServer = await MongoMemoryServer.create();
    uri = memServer.getUri('empireone');
    inMemory = true;
    console.warn('⚠  MONGODB_URI not set — using a TEMPORARY in-memory database. Data is lost on restart.');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log(`✓ MongoDB connected (${inMemory ? 'in-memory' : mongoose.connection.host}/${mongoose.connection.name})`);
  return { uri, inMemory };
}

module.exports = { connectDB };
