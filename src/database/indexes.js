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
}
