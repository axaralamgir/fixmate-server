import { ObjectId } from "mongodb";

import {
  ACTIVE_BOOKING_STATUSES,
  BOOKING_TRANSITION_RULES,
  BOOKING_TRANSITIONS,
} from "../config/constants.js";
import { getDb } from "../database/mongo.js";
import { ApiError } from "../utils/ApiError.js";
import {
  customerBookingProjection,
  toCustomerBooking,
} from "../utils/booking-response.js";

const PUBLIC_SERVICE_FILTER = { approvalStatus: "approved", isAvailable: true };

const SERVICE_SNAPSHOT_PROJECTION = {
  title: 1,
  category: 1,
  image: 1,
  description: 1,
  basePrice: 1,
  estimatedDuration: 1,
  serviceMode: 1,
  serviceArea: 1,
  technicianId: 1,
  technicianName: 1,
  technicianEmail: 1,
};

const bookingsCollection = () => getDb().collection("bookings");
const servicesCollection = () => getDb().collection("services");

const toObjectId = (id) => {
  if (typeof id !== "string" || !ObjectId.isValid(id)) {
    throw ApiError.notFound("Booking not found.");
  }
  return new ObjectId(id);
};

/** Customers can only book services that are currently public. */
async function getBookableService(serviceId) {
  if (typeof serviceId !== "string" || !ObjectId.isValid(serviceId)) {
    throw ApiError.notFound("Service not found.");
  }

  const service = await servicesCollection().findOne(
    { _id: new ObjectId(serviceId), ...PUBLIC_SERVICE_FILTER },
    { projection: SERVICE_SNAPSHOT_PROJECTION },
  );

  if (!service) {
    throw ApiError.notFound("Service not found or no longer available.");
  }

  return service;
}

const isDuplicateKeyError = (error) =>
  error?.code === 11000 || error?.codeName === "DuplicateKey";

const TRANSITION_ERRORS = {
  accepted: "Only requested jobs can be accepted.",
  rejected: "Only requested jobs can be rejected.",
  cancelled: "Only requested bookings can be cancelled.",
  "in-progress": "Only accepted jobs can be started.",
  completed: "Only in-progress jobs can be completed.",
};

/**
 * One atomic update owns every status change. The filter carries the actor's
 * ownership and the exact source status, so repeated, skipped or terminal
 * transitions cannot match even under concurrent requests.
 */
async function transitionBooking(userId, id, toStatus, input = {}) {
  const rule = BOOKING_TRANSITION_RULES[toStatus];
  if (!rule || !BOOKING_TRANSITIONS[rule.from]?.includes(toStatus)) {
    throw ApiError.badRequest("Invalid booking status transition.");
  }

  const bookingId = toObjectId(id);
  const actorId = toObjectId(userId);
  const fieldsToSet = { status: toStatus, updatedAt: new Date() };

  // finalAmount is the only monetary value a technician may supply here.
  if (toStatus === "completed") {
    const { finalAmount } = input;
    if (
      typeof finalAmount !== "number" ||
      !Number.isFinite(finalAmount) ||
      finalAmount <= 0
    ) {
      throw ApiError.badRequest("Final amount must be greater than zero.");
    }
    fieldsToSet.finalAmount = finalAmount;
  }

  const updated = await bookingsCollection().findOneAndUpdate(
    { _id: bookingId, [rule.ownerField]: actorId, status: rule.from },
    { $set: fieldsToSet },
    { returnDocument: "after", projection: customerBookingProjection },
  );

  if (updated) {
    return toCustomerBooking(updated);
  }

  const existing = await bookingsCollection().findOne(
    { _id: bookingId, [rule.ownerField]: actorId },
    { projection: { status: 1 } },
  );

  if (!existing) {
    // Another actor's booking is indistinguishable from a missing booking.
    throw ApiError.notFound("Booking not found.");
  }

  throw ApiError.badRequest(TRANSITION_ERRORS[toStatus] || "Invalid booking status transition.");
}

const transitionAs = (expectedOwnerField) => (userId, id, toStatus, input) => {
  const rule = BOOKING_TRANSITION_RULES[toStatus];
  if (!rule || rule.ownerField !== expectedOwnerField) {
    throw ApiError.forbidden("You do not have permission to do that.");
  }
  return transitionBooking(userId, id, toStatus, input);
};

export const transitionTechnicianBooking = transitionAs("technicianId");
export const transitionCustomerBooking = transitionAs("customerId");

export async function listCustomerBookings(userId) {
  const bookings = await bookingsCollection()
    .find(
      { customerId: toObjectId(userId) },
      { projection: customerBookingProjection },
    )
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return bookings.map(toCustomerBooking);
}

/** Read-only dashboard list: ownership comes from the token, never the query. */
export async function listTechnicianBookings(userId, status) {
  const filter = { technicianId: toObjectId(userId) };
  if (status && status !== "all") filter.status = status;

  const bookings = await bookingsCollection()
    .find(filter, { projection: customerBookingProjection })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return bookings.map(toCustomerBooking);
}

/** Read-only admin list with the same serializer and status filter. */
export async function listAdminBookings(status) {
  const filter = status && status !== "all" ? { status } : {};

  const bookings = await bookingsCollection()
    .find(filter, { projection: customerBookingProjection })
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return bookings.map(toCustomerBooking);
}

export async function createCustomerBooking(userId, user, input) {
  const customerId = toObjectId(userId);
  const service = await getBookableService(input.serviceId);

  // Friendly pre-check. The unique partial index below is the final guard.
  const activeCount = await bookingsCollection().countDocuments(
    {
      customerId,
      serviceId: service._id,
      status: { $in: ACTIVE_BOOKING_STATUSES },
    },
    { limit: 1 },
  );

  if (activeCount > 0) {
    throw ApiError.conflict("You already have an active request for this service.");
  }

  const now = new Date();
  const document = {
    customerId,
    customerName: user.name,
    customerEmail: user.email,
    customerPhone: input.phone,
    customerAddress: input.address,
    serviceId: service._id,
    serviceTitle: service.title,
    serviceCategory: service.category,
    serviceImage: service.image || null,
    serviceArea: service.serviceArea,
    serviceMode: service.serviceMode,
    estimatedDuration: service.estimatedDuration,
    technicianId: service.technicianId ?? null,
    technicianName: service.technicianName,
    technicianEmail: service.technicianEmail ?? null,
    amount: service.basePrice,
    preferredDate: input.preferredDate,
    problemDescription: input.problemDescription,
    status: "requested",
    paymentStatus: "unpaid",
    createdAt: now,
    updatedAt: now,
  };

  let result;
  try {
    result = await bookingsCollection().insertOne(document);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw ApiError.conflict("You already have an active request for this service.");
    }
    throw error;
  }

  return toCustomerBooking({ ...document, _id: result.insertedId });
}

export function cancelCustomerBooking(userId, id) {
  return transitionCustomerBooking(userId, id, "cancelled");
}
