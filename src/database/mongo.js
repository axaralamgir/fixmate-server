import { MongoClient } from "mongodb";

import { env } from "../config/env.js";
import { ensureIndexes } from "./indexes.js";

/**
 * Single shared MongoClient for the whole process.
 * The connection is opened once at startup and reused by every request.
 */
let client = null;
let db = null;
let status = "not_configured";
let lastError = null;

const RETRY_DELAY_MS = 5000;
let retryTimer = null;

export const getDb = () => {
  if (!db) {
    throw new Error("Database is not connected yet.");
  }
  return db;
};

export const getDbStatus = () => ({
  status,
  name: db ? db.databaseName : env.databaseName,
  error: lastError ? lastError.message : null,
});

const connect = async () => {
  if (!env.mongodbUri) {
    status = "not_configured";
    lastError = new Error("MONGODB_URI is not set in server/.env");
    console.warn(`[db] ${lastError.message}`);
    return;
  }

  try {
    status = "connecting";
    client = new MongoClient(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
    await client.connect();
    db = client.db(env.databaseName);
    await db.command({ ping: 1 });
    try {
      await ensureIndexes(db);
    } catch (error) {
      // An index problem should be visible, but it must not take the API offline.
      console.warn(`[db] Could not ensure indexes: ${error.message}`);
    }
    status = "connected";
    lastError = null;
    console.log(`[db] Connected to MongoDB database "${db.databaseName}"`);
  } catch (error) {
    status = "error";
    lastError = error;
    console.error(`[db] MongoDB connection failed: ${error.message}`);
    await closeClient();
    scheduleRetry();
  }
};

const closeClient = async () => {
  if (client) {
    await client.close().catch(() => {});
    client = null;
    db = null;
  }
};

const scheduleRetry = () => {
  if (retryTimer) return;
  retryTimer = setTimeout(async () => {
    retryTimer = null;
    console.log("[db] Retrying MongoDB connection...");
    await connect();
  }, RETRY_DELAY_MS);
  // Do not keep the process alive just for a retry timer.
  retryTimer.unref?.();
};

export const connectToDatabase = async () => {
  await connect();
};

export const disconnectFromDatabase = async () => {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  await closeClient();
  status = "disconnected";
};
