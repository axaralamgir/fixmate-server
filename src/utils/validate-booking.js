import { ObjectId } from "mongodb";

import { BOOKING_STATUSES, PHONE_PATTERN } from "../config/constants.js";
import { ApiError } from "./ApiError.js";

const invalid = (errors) =>
  new ApiError(400, "Please correct the highlighted fields.", { errors });

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const readString = (body, key, label, { min, max }, errors) => {
  const value = body?.[key];
  if (typeof value !== "string") {
    errors[key] = `${label} is required.`;
    return "";
  }

  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    errors[key] = `${label} must be between ${min} and ${max} characters.`;
    return "";
  }

  return trimmed;
};

/**
 * Normalize a YYYY-MM-DD date without letting JavaScript reinterpret it in the
 * server's local timezone. Past dates are rejected here as well as in the form.
 */
const readPreferredDate = (body, errors) => {
  const value = body?.preferredDate;
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    errors.preferredDate = "Choose a valid date.";
    return "";
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  if (!isRealDate) {
    errors.preferredDate = "Choose a valid date.";
    return "";
  }

  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (date.getTime() < today) {
    errors.preferredDate = "Choose today or a future date.";
    return "";
  }

  return value;
};

/**
 * Validate only customer-supplied request fields. Identity, service details,
 * technician details, status and payment status are always assigned server-side.
 */
export function validateBookingInput(body) {
  const errors = {};

  if (typeof body?.serviceId !== "string" || !ObjectId.isValid(body.serviceId)) {
    errors.serviceId = "Choose a valid service.";
  }

  const phone = readString(body, "phone", "Phone", { min: 7, max: 30 }, errors);
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.phone = "Enter a valid phone number.";
  }

  const address = readString(body, "address", "Address", { min: 5, max: 200 }, errors);
  const preferredDate = readPreferredDate(body, errors);
  const problemDescription = readString(
    body,
    "problemDescription",
    "Problem description",
    { min: 20, max: 1000 },
    errors,
  );

  if (Object.keys(errors).length > 0) {
    throw invalid(errors);
  }

  return {
    serviceId: body.serviceId,
    phone,
    address,
    preferredDate,
    problemDescription,
  };
}

/**
 * Only the completion action may supply a monetary value. Status, ownership,
 * payment status and all other booking fields are ignored if sent by a client.
 */
export function validateFinalAmountInput(body) {
  const raw =
    typeof body?.finalAmount === "string" ? body.finalAmount.trim() : body?.finalAmount;
  const parsed = Number(raw);
  const finalAmount = Math.round((parsed + Number.EPSILON) * 100) / 100;

  if (
    !raw ||
    !Number.isFinite(parsed) ||
    parsed <= 0 ||
    parsed > 1_000_000 ||
    finalAmount <= 0
  ) {
    throw invalid({ finalAmount: "Enter a final amount greater than zero." });
  }

  return finalAmount;
}

/** Optional booking list filter: "all" (default) or one known status value. */
export function validateBookingStatusFilter(value) {
  if (value === undefined || value === null || value === "") return "all";
  if (typeof value !== "string") {
    throw ApiError.badRequest("Unknown booking status filter.");
  }
  if (value === "all" || BOOKING_STATUSES.includes(value)) return value;
  throw ApiError.badRequest("Unknown booking status filter.");
}
