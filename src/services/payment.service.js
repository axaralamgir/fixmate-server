import { ObjectId } from "mongodb";

import { getDb } from "../database/mongo.js";
import { paymentProjection, toPayment } from "../utils/payment-response.js";

const paymentsCollection = () => getDb().collection("payments");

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
