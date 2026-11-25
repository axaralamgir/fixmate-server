import cors from "cors";
import express from "express";

import { env } from "./config/env.js";
import apiRoutes from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

const app = express();

app.disable("x-powered-by");

const corsOptions = {
  origin(origin, callback) {
    // Allow server-to-server tools (curl, Postman, health checks) with no Origin header.
    if (!origin || env.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(
  express.json({
    limit: "1mb",
    // Stripe verifies a signature over the exact bytes it sent.
    verify: (req, _res, buffer) => {
      if (req.originalUrl === "/api/payments/webhook") {
        req.rawBody = Buffer.from(buffer);
      }
    },
  }),
);
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== "production") {
  app.use((req, _res, next) => {
    console.log(`[api] ${req.method} ${req.originalUrl}`);
    next();
  });
}

app.use("/api", apiRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
