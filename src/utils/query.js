import { DEFAULT_PUBLIC_LIMIT, MAX_PUBLIC_LIMIT } from "../config/constants.js";

/** Clamp client-supplied limits so public reads stay bounded. */
export const safeLimit = (value) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_PUBLIC_LIMIT;
  return Math.min(Math.max(parsed, 1), MAX_PUBLIC_LIMIT);
};
