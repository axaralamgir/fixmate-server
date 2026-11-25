import {
  ALLOWED_IMAGE_TYPES,
  APPROVAL_STATUSES,
  REVIEW_STATUSES,
  SERVICE_CATEGORIES,
  SERVICE_MODES,
} from "../config/constants.js";
import { ApiError } from "./ApiError.js";

const invalid = (errors) =>
  new ApiError(400, "Please correct the highlighted fields.", { errors });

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

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * Validate technician-submitted listing fields. Identity, ownership, approval
 * status and availability are assigned by the service layer, never from here.
 */
export function validateServiceInput(body) {
  const errors = {};

  const title = readString(body, "title", "Title", { min: 3, max: 100 }, errors);
  const description = readString(
    body,
    "description",
    "Description",
    { min: 20, max: 1000 },
    errors,
  );
  const estimatedDuration = readString(
    body,
    "estimatedDuration",
    "Estimated duration",
    { min: 2, max: 80 },
    errors,
  );
  const serviceArea = readString(
    body,
    "serviceArea",
    "Service area",
    { min: 2, max: 120 },
    errors,
  );
  const image = readString(body, "image", "Image", { min: 10, max: 500 }, errors);

  if (image && !isHttpUrl(image)) {
    errors.image = "Upload a service image before publishing.";
  }

  if (!SERVICE_CATEGORIES.includes(body?.category)) {
    errors.category = "Choose a valid service category.";
  }

  if (!SERVICE_MODES.includes(body?.serviceMode)) {
    errors.serviceMode = "Choose a valid service mode.";
  }

  const rawPrice =
    typeof body?.basePrice === "string" ? body.basePrice.trim() : body?.basePrice;
  const basePrice = Number(rawPrice);
  if (!rawPrice || !Number.isFinite(basePrice) || basePrice <= 0 || basePrice > 1_000_000) {
    errors.basePrice = "Enter a price greater than zero.";
  }

  if (Object.keys(errors).length > 0) {
    throw invalid(errors);
  }

  return {
    title,
    category: body.category,
    description,
    image,
    basePrice,
    estimatedDuration,
    serviceMode: body.serviceMode,
    serviceArea,
  };
}

export function validateAvailabilityInput(body) {
  if (typeof body?.isAvailable !== "boolean") {
    throw invalid({ isAvailable: "Availability must be true or false." });
  }
  return body.isAvailable;
}

export function validateApprovalInput(body) {
  if (!REVIEW_STATUSES.includes(body?.approvalStatus)) {
    throw invalid({ approvalStatus: "Choose approve or reject." });
  }
  return body.approvalStatus;
}

export function validateStatusFilter(value) {
  if (!value || value === "all") return "all";
  if (APPROVAL_STATUSES.includes(value)) return value;
  throw ApiError.badRequest("Unknown approval status filter.");
}
