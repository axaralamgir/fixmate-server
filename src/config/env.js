import dotenv from "dotenv";

dotenv.config();

const toList = (value) =>
  (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || "",
  databaseName: process.env.DATABASE_NAME || "fixmate",
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  corsOrigins: toList(process.env.CORS_ORIGIN || "http://localhost:3000"),
  betterAuthUrl: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  betterAuthJwksUrl:
    process.env.BETTER_AUTH_JWKS_URL ||
    `${process.env.BETTER_AUTH_URL || "http://localhost:3000"}/api/auth/jwks`,
  jwtSecret: process.env.JWT_SECRET || "",
  imgbbApiKey: process.env.IMGBB_API_KEY || "",
  revalidateSecret: process.env.REVALIDATE_SECRET || "",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  stripeCurrency: process.env.STRIPE_CURRENCY || "bdt",
  // Optional local-test overrides for a mock Stripe API; never needed in production.
  stripeApiHost: process.env.STRIPE_API_HOST || "",
  stripeApiPort: process.env.STRIPE_API_PORT || "",
  stripeApiProtocol: process.env.STRIPE_API_PROTOCOL || "https",
};

export const isProduction = env.nodeEnv === "production";
