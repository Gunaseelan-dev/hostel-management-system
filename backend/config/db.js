const mongoose = require('mongoose');
const config = require('./env');

/**
 * Connect to MongoDB Atlas (or configured MONGO_URI).
 */
const connectDB = async (uri = config.mongoUri) => {
  if (!uri) {
    throw new Error('MONGO_URI is not configured. Check your .env file.');
  }

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  return conn;
};

module.exports = connectDB;
