import { ObjectId } from "mongodb";

import { env } from "../config/env.js";
import { getDb } from "../database/mongo.js";
import { ApiError } from "../utils/ApiError.js";
import { customerBookingProjection } from "../utils/booking-response.js";
import { paymentProjection, toPayment } from "../utils/payment-response.js";
import {
  getStripe,
  getWebhookStripe,
  toPaymentError,
  toStripeAmount,
} from "../utils/stripe.js";

const bookingsCollection = () => getDb().collection("bookings");
const paymentsCollection = () => getDb().collection("payments");

const WEBHOOK_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
]);

const toObjectId = (id, message = "Booking not found.") => {
  if (typeof id !== "string" || !ObjectId.isValid(id)) {
    throw ApiError.notFound(message);
  }
  return new ObjectId(id);
};

const referenceId = (value) => {
  if (!value) return null;
  return typeof value === "string" ? value : referenceId(value.id);
};

/** Only a completed booking with a positive server-owned amount is payable. */
const payableAmount = (booking) => {
  const amount = Number(booking?.finalAmount ?? booking?.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw ApiError.badRequest("This booking has no payable amount.");
  }
  return Math.round((amount + Number.EPSILON) * 100) / 100;
};

async function findPayableBooking(bookingId, expectedCustomerId) {
  const bookingObjectId = toObjectId(bookingId);
  const filter = { _id: bookingObjectId };

  if (expectedCustomerId) {
    filter.customerId = toObjectId(expectedCustomerId, "Booking not found.");
  }

  const booking = await bookingsCollection().findOne(filter, {
    projection: customerBookingProjection,
  });

  if (!booking) {
    throw ApiError.notFound("Booking not found.");
  }
  if (booking.status !== "completed") {
    throw ApiError.badRequest("Only completed jobs can be paid.");
  }
  if (booking.paymentStatus !== "unpaid") {
    throw ApiError.badRequest("This booking has already been paid.");
  }

  const existingPayment = await paymentsCollection().findOne(
    { bookingId: bookingObjectId, status: "paid" },
    { projection: { _id: 1 } },
  );
  if (existingPayment) {
    throw ApiError.badRequest("This booking has already been paid.");
  }

  return { booking, amount: payableAmount(booking) };
}

/**
 * Customer identity is taken only from the verified token. Payments may store
 * it directly or on an embedded booking, and as an ObjectId or a string.
 */
const customerFilter = (user) => {
  const id = ObjectId.isValid(user.id) ? new ObjectId(user.id) : user.id;
  return {
    $or: [
      { customerId: id },
      { "booking.customerId": id },
      { customerId: user.id },
      { "booking.customerId": user.id },
    ],
  };
};

export async function listCustomerPayments(user) {
  const payments = await paymentsCollection()
    .find(customerFilter(user), { projection: paymentProjection })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return payments.map(toPayment);
}

export async function listAllPayments() {
  const payments = await paymentsCollection()
    .find({}, { projection: paymentProjection })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return payments.map(toPayment);
}

/**
 * Create a Stripe Checkout Session from server-read booking data. The client
 * supplies only the booking ID; amount, currency and identity never come from
 * the request body.
 */
export async function createCheckoutSession(userId, bookingId) {
  const { booking, amount } = await findPayableBooking(bookingId, userId);
  const stripe = getStripe();
  const bookingRef = String(booking._id);
  const customerId = String(booking.customerId);
  const currency = env.stripeCurrency.toLowerCase();
  const baseUrl = env.clientUrl.replace(/\/$/, "");

  try {
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer_email: booking.customerEmail || undefined,
        client_reference_id: bookingRef,
        metadata: {
          bookingId: bookingRef,
          customerId,
          customerEmail: booking.customerEmail || "",
        },
        payment_intent_data: {
          metadata: { bookingId: bookingRef, customerId },
        },
        line_items: [
          {
            price_data: {
              currency,
              product_data: {
                name: booking.serviceTitle || "Repair service",
                description: `FixMate repair booking: ${booking.serviceCategory || "Appliance service"}`,
              },
              unit_amount: toStripeAmount(amount),
            },
            quantity: 1,
          },
        ],
        success_url: `${baseUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/payment/cancel?bookingId=${encodeURIComponent(bookingRef)}`,
      },
      // Reusing the key makes repeated clicks return the same Checkout Session.
      { idempotencyKey: `checkout:${bookingRef}:${toStripeAmount(amount)}` },
    );

    return { sessionId: session.id, url: session.url };
  } catch (error) {
    throw toPaymentError(error);
  }
}

/** Atomically claim one paid payment document for a booking. */
async function claimPayment(document, bookingObjectId) {
  try {
    const result = await paymentsCollection().updateOne(
      { bookingId: bookingObjectId, status: "paid" },
      { $setOnInsert: document },
      { upsert: true },
    );

    if (result.upsertedId) {
      return paymentsCollection().findOne({ _id: result.upsertedId });
    }

    const existing = await paymentsCollection().findOne({
      bookingId: bookingObjectId,
      status: "paid",
    });
    if (!existing) {
      throw ApiError.conflict("Payment could not be recorded.");
    }
    return existing;
  } catch (error) {
    if (error?.code === 11000) {
      const existing = await paymentsCollection().findOne({
        bookingId: bookingObjectId,
        status: "paid",
      });
      if (existing) return existing;
    }
    throw error;
  }
}

/**
 * Verify Stripe's session against the stored booking before writing anything.
 * The same function serves the authenticated success page and the signed
 * webhook, which keeps both paths equally strict and idempotent.
 */
export async function recordPaidCheckout(session, { expectedCustomerId } = {}) {
  if (session?.mode && session.mode !== "payment") {
    throw ApiError.badRequest("Invalid Stripe Checkout Session.");
  }
  if (session?.payment_status !== "paid") {
    throw ApiError.badRequest("Payment has not completed yet.");
  }

  const bookingRef = session.metadata?.bookingId || session.client_reference_id;
  const sessionId = referenceId(session.id);
  if (!bookingRef || !ObjectId.isValid(bookingRef)) {
    throw ApiError.badRequest("Stripe session is missing booking metadata.");
  }

  const bookingObjectId = new ObjectId(bookingRef);
  const booking = await bookingsCollection().findOne(
    { _id: bookingObjectId },
    { projection: customerBookingProjection },
  );

  if (!booking) {
    throw ApiError.notFound("Booking not found.");
  }
  if (expectedCustomerId && String(booking.customerId) !== String(expectedCustomerId)) {
    throw ApiError.notFound("Booking not found.");
  }

  const metadataCustomerId = session.metadata?.customerId;
  if (metadataCustomerId && String(booking.customerId) !== String(metadataCustomerId)) {
    throw ApiError.badRequest("Stripe session does not match this booking.");
  }
  if (booking.status !== "completed") {
    throw ApiError.badRequest("Only completed jobs can be paid.");
  }

  const amount = payableAmount(booking);
  if (
    session.amount_total !== null &&
    session.amount_total !== undefined &&
    Number(session.amount_total) !== toStripeAmount(amount)
  ) {
    throw ApiError.badRequest("Payment amount does not match this booking.");
  }
  if (
    session.currency &&
    String(session.currency).toLowerCase() !== env.stripeCurrency.toLowerCase()
  ) {
    throw ApiError.badRequest("Payment currency does not match this booking.");
  }

  const now = new Date();
  const payment = await claimPayment(
    {
      bookingId: bookingObjectId,
      customerId: booking.customerId,
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      technicianName: booking.technicianName,
      serviceTitle: booking.serviceTitle,
      amount,
      currency: env.stripeCurrency.toLowerCase(),
      transactionId: referenceId(session.payment_intent) || sessionId,
      stripeSessionId: sessionId,
      status: "paid",
      paymentStatus: "paid",
      createdAt: now,
      updatedAt: now,
    },
    bookingObjectId,
  );

  await bookingsCollection().updateOne(
    { _id: bookingObjectId, status: "completed", paymentStatus: "unpaid" },
    { $set: { paymentStatus: "paid", updatedAt: now } },
  );

  return toPayment(payment);
}

/** Called by the authenticated success page after Stripe redirects back. */
export async function verifyCheckoutSession(sessionId, userId) {
  if (typeof sessionId !== "string" || !sessionId.trim()) {
    throw ApiError.badRequest("A Stripe session ID is required.");
  }

  const stripe = getStripe();
  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId.trim());
  } catch (error) {
    throw toPaymentError(error, "Could not verify this payment session.");
  }

  const payment = await recordPaidCheckout(session, { expectedCustomerId: userId });
  return { bookingId: payment.bookingId, payment };
}

/** Called by the unauthenticated webhook; trust comes from Stripe's signature. */
export async function processStripeWebhook(rawBody, signature) {
  const stripe = getWebhookStripe();
  let event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
  } catch {
    throw ApiError.badRequest("Invalid Stripe webhook signature.");
  }

  if (!WEBHOOK_EVENTS.has(event.type)) {
    return { received: true, processed: false, type: event.type };
  }

  const payment = await recordPaidCheckout(event.data.object);
  return { received: true, processed: true, type: event.type, payment };
}
