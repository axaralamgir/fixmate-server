export const SERVICE_CATEGORIES = [
  "Smartphone",
  "Laptop & PC",
  "AC",
  "Refrigerator",
  "TV",
  "Washing Machine",
  "Electrical",
];

export const SERVICE_MODES = ["Home Visit", "Shop Drop-off"];

/** Public directory sort values accepted by the Express API. */
export const PUBLIC_SERVICE_SORTS = ["price_asc", "price_desc", "newest"];

export const MAX_PUBLIC_SEARCH_LENGTH = 80;

export const APPROVAL_STATUSES = ["pending", "approved", "rejected"];
export const REVIEW_STATUSES = ["approved", "rejected"];

/** Admin list order: work needing attention first. */
export const APPROVAL_SORT_RANK = { pending: 0, rejected: 1, approved: 2 };

export const BOOKING_STATUSES = [
  "requested",
  "accepted",
  "rejected",
  "in-progress",
  "completed",
  "cancelled",
];

/** A customer may have only one of these per service at a time. */
export const ACTIVE_BOOKING_STATUSES = ["requested", "accepted", "in-progress"];

/**
 * The only server-authoritative job status transitions. Any status pair not in
 * this table is invalid, no matter what a client sends.
 */
export const BOOKING_TRANSITIONS = {
  requested: ["accepted", "rejected", "cancelled"],
  accepted: ["in-progress"],
  "in-progress": ["completed"],
};

export const TERMINAL_BOOKING_STATUSES = ["rejected", "cancelled", "completed"];

/** Each target status has exactly one source status and one authorized actor. */
export const BOOKING_TRANSITION_RULES = {
  accepted: { from: "requested", ownerField: "technicianId" },
  rejected: { from: "requested", ownerField: "technicianId" },
  cancelled: { from: "requested", ownerField: "customerId" },
  "in-progress": { from: "accepted", ownerField: "technicianId" },
  completed: { from: "in-progress", ownerField: "technicianId" },
};

export const PAYMENT_STATUSES = ["unpaid", "paid"];

export const USER_ROLES = ["customer", "technician", "admin"];

/** Shared by booking requests and profile updates. */
export const PHONE_PATTERN = /^[0-9+()\-\s]{7,30}$/;

/** Admin list reads are bounded, but allow more rows than public pages. */
export const DEFAULT_ADMIN_LIMIT = 50;
export const MAX_ADMIN_LIMIT = 100;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export const DEFAULT_PUBLIC_LIMIT = 24;
export const MAX_PUBLIC_LIMIT = 50;

/** Fields safe to expose on public service pages. */
export const PUBLIC_SERVICE_FIELDS = [
  "title",
  "category",
  "description",
  "image",
  "basePrice",
  "estimatedDuration",
  "serviceMode",
  "serviceArea",
  "technicianName",
  "createdAt",
];
