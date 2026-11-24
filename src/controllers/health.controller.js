import { getDbStatus } from "../database/mongo.js";

const startedAt = Date.now();

export const getHealth = (_req, res) => {
  const database = getDbStatus();

  res.status(200).json({
    success: true,
    service: "fixmate-api",
    status: "ok",
    environment: process.env.NODE_ENV || "development",
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    timestamp: new Date().toISOString(),
    database: {
      status: database.status,
      name: database.name,
    },
  });
};
