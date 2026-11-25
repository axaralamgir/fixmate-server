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
