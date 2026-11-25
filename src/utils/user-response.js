/** Fields exposed on user-list and profile reads; passwords are never included. */
const ADMIN_USER_FIELDS = [
  "name",
  "email",
  "image",
  "role",
  "phone",
  "area",
  "bio",
  "createdAt",
];

const PROFILE_FIELDS = ["name", "email", "image", "role", "phone", "area", "bio"];

const projectionFor = (fields) => Object.fromEntries(fields.map((field) => [field, 1]));

export const adminUserProjection = projectionFor(ADMIN_USER_FIELDS);
export const profileUserProjection = projectionFor(PROFILE_FIELDS);

const serialize = (field, value) => {
  if (field === "createdAt") return value ? new Date(value).toISOString() : null;
  if (field === "image") return value || null;
  if (field === "role") return value || "customer";
  return value ?? null;
};

const serializeFields = (doc, fields) =>
  Object.fromEntries(fields.map((field) => [field, serialize(field, doc[field])]));

/** Convert a Better Auth user document into the admin list shape. */
export const toAdminUser = (doc) => ({
  id: String(doc._id),
  ...serializeFields(doc, ADMIN_USER_FIELDS),
});

/** Convert a Better Auth user document into the self-service profile shape. */
export const toProfileUser = (doc) => ({
  id: String(doc._id),
  ...serializeFields(doc, PROFILE_FIELDS),
});
