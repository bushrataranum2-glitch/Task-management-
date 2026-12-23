const mongoose = require('mongoose');

let memoryServer = null;

mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

/**
 * Connects to MongoDB using process.env.MONGO_URI.
 * Supports an explicit USE_IN_MEMORY_DB=true mode for isolated tests or local evaluation
 * when a MongoDB daemon is not installed.
 */
async function connectDB() {
  const useMemory = process.env.USE_IN_MEMORY_DB === 'true';
  let uri = process.env.MONGO_URI;

  if (useMemory) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Using in-memory MongoDB instance (USE_IN_MEMORY_DB=true)');
  }

  if (!uri) {
    throw new Error(
      'MONGO_URI is not configured. Copy .env.example to .env and set your MongoDB connection string (or set USE_IN_MEMORY_DB=true for temporary local evaluation).'
    );
  }

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  console.log(`[DB] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
