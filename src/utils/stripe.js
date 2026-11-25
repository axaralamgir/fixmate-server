import Stripe from "stripe";

import { env } from "../config/env.js";
import { ApiError } from "./ApiError.js";

const clientOptions = {
  ...(env.stripeApiHost ? { host: env.stripeApiHost } : {}),
  ...(env.stripeApiPort ? { port: env.stripeApiPort } : {}),
  protocol: env.stripeApiProtocol,
  maxNetworkRetries: 1,
};

let apiClient = null;
let webhookClient = null;

/** The secret key is required only when the server talks to Stripe's API. */
export function getStripe() {
  if (!env.stripeSecretKey) {
    throw ApiError.unavailable("Payments are not configured yet.");
  }

  if (!apiClient) {
    apiClient = new Stripe(env.stripeSecretKey, clientOptions);
  }

  return apiClient;
}

/**
 * Webhook signature checks are local HMAC verification and need no API key.
 * A placeholder lets Stripe's SDK verify even before the secret key is set.
 */
export function getWebhookStripe() {
  if (!env.stripeWebhookSecret) {
    throw ApiError.unavailable("Stripe webhooks are not configured yet.");
  }

  if (!webhookClient) {
    webhookClient = new Stripe(
      env.stripeSecretKey || env.stripeWebhookSecret || "sk_test_unconfigured",
      clientOptions,
    );
  }

  return webhookClient;
}

/** Express stores BDT amounts; Stripe expects the smallest currency unit. */
export function toStripeAmount(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100);
}

/** Never leak a raw Stripe SDK error shape to the client. */
export function toPaymentError(error, fallback = "Stripe could not process this request.") {
  if (error instanceof ApiError) return error;
  return ApiError.badGateway(error?.message || fallback);
}
