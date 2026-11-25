import {
  createCheckoutSession,
  listAllPayments,
  listCustomerPayments,
  processStripeWebhook,
  verifyCheckoutSession,
} from "../services/payment.service.js";
import { ApiError } from "../utils/ApiError.js";

export const listMyPayments = async (req, res, next) => {
  try {
    const payments = await listCustomerPayments(req.auth.user);

    res.status(200).json({
      success: true,
      count: payments.length,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
};

export const listAdminPayments = async (req, res, next) => {
  try {
    const payments = await listAllPayments();
    const totalRevenue = payments.reduce(
      (total, payment) => total + (typeof payment.amount === "number" ? payment.amount : 0),
      0,
    );

    res.status(200).json({
      success: true,
      count: payments.length,
      totalRevenue,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
};

export const createCheckout = async (req, res, next) => {
  try {
    if (typeof req.body?.bookingId !== "string" || !req.body.bookingId.trim()) {
      throw ApiError.badRequest("A booking ID is required.");
    }

    const session = await createCheckoutSession(
      req.auth.user.id,
      req.body.bookingId.trim(),
    );

    res.status(201).json({ success: true, data: session });
  } catch (error) {
    next(error);
  }
};

export const verifyCheckout = async (req, res, next) => {
  try {
    const sessionId = req.query?.session_id || req.body?.sessionId;
    const result = await verifyCheckoutSession(sessionId, req.auth.user.id);

    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const stripeWebhook = async (req, res, next) => {
  try {
    const signature = req.get("stripe-signature");
    if (!signature) {
      throw ApiError.badRequest("Missing Stripe signature.");
    }
    if (!Buffer.isBuffer(req.rawBody)) {
      throw ApiError.badRequest("Raw webhook body is unavailable.");
    }

    const result = await processStripeWebhook(req.rawBody, signature);
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};
