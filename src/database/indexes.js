import { ACTIVE_BOOKING_STATUSES } from "../config/constants.js";

/**
 * Database-level protection for the "one active request per customer/service"
 * rule. Application checks give a friendly message; this index closes the race
 * between two simultaneous submissions.
 */
export async function ensureIndexes(db) {
  const bookings = db.collection("bookings");

  await bookings.createIndex(
    { customerId: 1, serviceId: 1 },
    {
      name: "uniq_active_customer_service",
      unique: true,
      partialFilterExpression: { status: { $in: ACTIVE_BOOKING_STATUSES } },
    },
  );

  await bookings.createIndex(
    { customerId: 1, createdAt: -1 },
    { name: "customer_bookings_recent" },
  );

  // Technician and admin dashboard reads filter/sort on these combinations.
  await bookings.createIndex(
    { technicianId: 1, createdAt: -1 },
    { name: "technician_bookings_recent" },
  );

  await bookings.createIndex(
    { technicianId: 1, status: 1, createdAt: -1 },
    { name: "technician_bookings_status_recent" },
  );

  await bookings.createIndex(
    { status: 1, createdAt: -1 },
    { name: "admin_bookings_status_recent" },
  );

  await bookings.createIndex({ createdAt: -1 }, { name: "admin_bookings_recent" });

  const payments = db.collection("payments");
  await payments.createIndex(
    { customerId: 1, createdAt: -1 },
    { name: "customer_payments_recent" },
  );
  await payments.createIndex({ createdAt: -1 }, { name: "admin_payments_recent" });

  // One completed job can produce at most one paid payment, even if the
  // success page and Stripe webhook both try to record it.
  await payments.createIndex(
    { bookingId: 1 },
    {
      name: "uniq_paid_payment_per_booking",
      unique: true,
      partialFilterExpression: { status: "paid" },
    },
  );
  await payments.createIndex(
    { stripeSessionId: 1 },
    {
      name: "uniq_stripe_checkout_session",
      unique: true,
      partialFilterExpression: { stripeSessionId: { $exists: true } },
    },
  );
}
