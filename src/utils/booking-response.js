/** Fields exposed to the customer who owns a booking. */
const CUSTOMER_BOOKING_FIELDS = [
  "serviceId",
  "serviceTitle",
  "serviceCategory",
  "serviceImage",
  "serviceArea",
  "serviceMode",
  "estimatedDuration",
  "amount",
  "finalAmount",
  "technicianId",
  "technicianName",
  "customerId",
  "customerName",
  "customerEmail",
  "customerPhone",
  "customerAddress",
  "preferredDate",
  "problemDescription",
  "status",
  "paymentStatus",
  "createdAt",
  "updatedAt",
];

const OBJECT_ID_FIELDS = new Set(["serviceId", "technicianId", "customerId"]);
const DATE_FIELDS = new Set(["createdAt", "updatedAt"]);

export const customerBookingProjection = Object.fromEntries(
  CUSTOMER_BOOKING_FIELDS.map((field) => [field, 1]),
);

const serialize = (field, value) => {
  if (OBJECT_ID_FIELDS.has(field)) return value ? String(value) : null;
  if (DATE_FIELDS.has(field)) return value ? new Date(value).toISOString() : null;
  return value ?? null;
};

/** Convert a booking document into the response shape used by customer pages. */
export const toCustomerBooking = (doc) => ({
  id: String(doc._id),
  ...Object.fromEntries(
    CUSTOMER_BOOKING_FIELDS.map((field) => [field, serialize(field, doc[field])]),
  ),
});
