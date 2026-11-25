import {
  DEFAULT_ADMIN_LIMIT,
  DEFAULT_PUBLIC_LIMIT,
  MAX_ADMIN_LIMIT,
  MAX_PUBLIC_LIMIT,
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
