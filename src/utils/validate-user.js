import { PHONE_PATTERN, USER_ROLES } from "../config/constants.js";
import { ApiError } from "./ApiError.js";

const invalid = (errors) =>
  new ApiError(400, "Please correct the highlighted fields.", { errors });

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const rejectUnknownFields = (body, allowed, errors) => {
  for (const key of Object.keys(body || {})) {
    if (!allowed.includes(key)) {
      errors[key] = "This field cannot be changed here.";
    }
  }
};

/** Admin role changes accept only { role }; identity fields are never writable. */
export function validateRoleInput(body) {
  const errors = {};
  rejectUnknownFields(body, ["role"], errors);

  if (!USER_ROLES.includes(body?.role)) {
    errors.role = "Choose customer, technician or admin.";
  }

  if (Object.keys(errors).length > 0) {
    throw invalid(errors);
  }

  return body.role;
}

/**
 * Profile edits are allowlisted field by field. Role, email, password and
 * approval status are auth-owned and must fail explicitly if submitted.
 */
export function validateProfileInput(body) {
  const errors = {};
  const input = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const allowed = ["name", "phone", "area", "bio", "image"];
  rejectUnknownFields(input, allowed, errors);

  const result = {};

  if (Object.prototype.hasOwnProperty.call(input, "name")) {
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (name.length < 2 || name.length > 80) {
      errors.name = "Name must be between 2 and 80 characters.";
    } else {
      result.name = name;
    }
  }

  if (Object.prototype.hasOwnProperty.call(input, "phone")) {
    const phone = typeof input.phone === "string" ? input.phone.trim() : "";
    if (phone.length < 7 || phone.length > 30 || !PHONE_PATTERN.test(phone)) {
      errors.phone = "Enter a valid phone number.";
    } else {
      result.phone = phone;
    }
  }

  if (Object.prototype.hasOwnProperty.call(input, "area")) {
    const area = typeof input.area === "string" ? input.area.trim() : null;
    if (area === null || (area !== "" && (area.length < 2 || area.length > 120))) {
      errors.area = "Area must be between 2 and 120 characters, or empty.";
    } else {
      result.area = area;
    }
  }

  if (Object.prototype.hasOwnProperty.call(input, "bio")) {
    const bio = typeof input.bio === "string" ? input.bio.trim() : null;
    if (bio === null || bio.length > 500) {
      errors.bio = "Bio must be 500 characters or fewer.";
    } else {
      result.bio = bio;
    }
  }

  if (Object.prototype.hasOwnProperty.call(input, "image")) {
    const raw = input.image;
    const image = typeof raw === "string" ? raw.trim() : raw;
    if (image === null || image === undefined || image === "") {
      // An empty image clears the avatar; keep Better Auth's null convention.
      result.image = null;
    } else if (typeof image !== "string" || !isHttpUrl(image)) {
      errors.image = "Enter an HTTP(S) image URL, or clear the image.";
    } else {
      result.image = image;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw invalid(errors);
  }

  if (Object.keys(result).length === 0) {
    throw ApiError.badRequest("Supply at least one profile field to update.");
  }

  return result;
}
