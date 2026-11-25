import {
  DEFAULT_ADMIN_LIMIT,
  DEFAULT_PUBLIC_LIMIT,
  MAX_ADMIN_LIMIT,
  MAX_PUBLIC_LIMIT,
  MAX_PUBLIC_SEARCH_LENGTH,
  PUBLIC_SERVICE_SORTS,
} from "../config/constants.js";

/** Clamp client-supplied limits so public reads stay bounded. */
export const safeLimit = (value) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_PUBLIC_LIMIT;
  return Math.min(Math.max(parsed, 1), MAX_PUBLIC_LIMIT);
};

/** Default 50, max 100 — keeps admin lists bounded without hiding small datasets. */
export const safeAdminLimit = (value) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_ADMIN_LIMIT;
  return Math.min(Math.max(parsed, 1), MAX_ADMIN_LIMIT);
};

const queryString = (value) => (typeof value === "string" ? value : "");

/**
 * Normalize untrusted public query strings into bounded values. Invalid
 * category, mode and sort values fall back to "no filter" / newest instead of
 * reaching MongoDB.
 */
export const normalizePublicServiceQuery = (query = {}) => ({
  category: queryString(query.category),
  mode: queryString(query.mode),
  q: queryString(query.q).trim().slice(0, MAX_PUBLIC_SEARCH_LENGTH),
  sort: PUBLIC_SERVICE_SORTS.includes(query.sort) ? query.sort : "newest",
});
