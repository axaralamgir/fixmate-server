/** Only read-only dashboard fields are projected from the payments collection. */
export const paymentProjection = {
  bookingId: 1,
  booking: 1,
  serviceTitle: 1,
  customerName: 1,
  technicianName: 1,
  amount: 1,
  transactionId: 1,
  status: 1,
  paymentStatus: 1,
  createdAt: 1,
};

const readId = (value) => {
  if (value === undefined || value === null) return null;
  return String(value);
};

const readNumber = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

/** Convert a payment document into the dashboard response shape. */
export const toPayment = (doc) => {
  const booking = doc.booking && typeof doc.booking === "object" ? doc.booking : null;
  const bookingRef = doc.bookingId ?? booking?._id ?? doc.booking;

  return {
    id: String(doc._id),
    bookingId: readId(bookingRef),
    serviceTitle: doc.serviceTitle ?? booking?.serviceTitle ?? null,
    customerName: doc.customerName ?? booking?.customerName ?? null,
    technicianName: doc.technicianName ?? booking?.technicianName ?? null,
    amount: readNumber(doc.amount ?? booking?.amount),
    transactionId: doc.transactionId ?? null,
    status: doc.status ?? doc.paymentStatus ?? null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
  };
};
