import { PUBLIC_SERVICE_FIELDS } from "../config/constants.js";

/** Projection shared by every public service read. */
export const publicServiceProjection = Object.fromEntries(
  PUBLIC_SERVICE_FIELDS.map((field) => [field, 1]),
);

/** Fields exposed only to the owning technician or an administrator. */
const MANAGED_SERVICE_FIELDS = [
  ...PUBLIC_SERVICE_FIELDS,
  "technicianEmail",
  "approvalStatus",
  "isAvailable",
  "updatedAt",
];

export const managedServiceProjection = Object.fromEntries(
  MANAGED_SERVICE_FIELDS.map((field) => [field, 1]),
);

const serialize = (field, value) =>
  field === "createdAt" || field === "updatedAt"
    ? value
      ? new Date(value).toISOString()
      : null
    : (value ?? null);

const serializeFields = (doc, fields) =>
  Object.fromEntries(fields.map((field) => [field, serialize(field, doc[field])]));

/** Convert a service document into the public response shape. */
export const toPublicService = (doc) => ({
  id: String(doc._id),
  ...serializeFields(doc, PUBLIC_SERVICE_FIELDS),
});

/** Convert a service document into the owner/admin response shape. */
export const toManagedService = (doc) => ({
  id: String(doc._id),
  ...serializeFields(doc, MANAGED_SERVICE_FIELDS),
});
