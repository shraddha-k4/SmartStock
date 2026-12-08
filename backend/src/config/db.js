// import mongoose from 'mongoose';
// import dns from 'dns';
// import { env } from './env.js';
// import { logger } from '../utils/logger.js';

// let memoryServer = null;

// export async function connectDatabase() {
//   if (mongoose.connection.readyState === 1) {
//     return mongoose.connection;
//   }

//   try {
//     // Fix Windows Node.js SRV DNS ECONNREFUSED for mongodb+srv:// Atlas URIs
//     if (env.mongoUri.startsWith('mongodb+srv://')) {
//       dns.setServers(['8.8.8.8', '1.1.1.1']);
//     }

//     const hasDbInUri = /mongodb(?:\+srv)?:\/\/[^/]+\/[^?]+/.test(env.mongoUri);
//     await mongoose.connect(env.mongoUri, {
//       serverSelectionTimeoutMS: 10000,
//       ...(hasDbInUri ? {} : { dbName: 'smart_inventory_db' }),
//     });
//     logger.info('Connected to MongoDB');
//     return mongoose.connection;
//   } catch (err) {
//     if (!env.isProduction && env.useMemoryDbFallback) {
//       logger.warn('MongoDB unreachable; starting development in-memory MongoDB fallback', {
//         reason: err.message,
//       });
//       const { MongoMemoryServer } = await import('mongodb-memory-server');
//       memoryServer = await MongoMemoryServer.create();
//       const memUri = memoryServer.getUri();
//       await mongoose.connect(memUri);
//       logger.info('Connected to development in-memory MongoDB');
//       return mongoose.connection;
//     }
//     throw err;
//   }
// }

// export async function disconnectDatabase() {
//   await mongoose.disconnect();
//   if (memoryServer) {
//     await memoryServer.stop();
//     memoryServer = null;
//   }
// }


import dns from "dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);

import mongoose from "mongoose";

export const connectDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully!");
  } catch (error) {
    console.log("MongoDB connection error:", error);
  }
};