import { PUBLIC_SERVICE_FIELDS } from "../config/constants.js";

/** Projection shared by every public service read. */
export const publicServiceProjection = Object.fromEntries(
  PUBLIC_SERVICE_FIELDS.map((field) => [field, 1]),
);

/** Convert a service document into the public response shape. */
export const toPublicService = (doc) => ({
  id: String(doc._id),
  ...Object.fromEntries(
    PUBLIC_SERVICE_FIELDS.map((field) => [
      field,
      field === "createdAt" && doc[field]
        ? new Date(doc[field]).toISOString()
        : doc[field] ?? null,
    ]),
  ),
});
