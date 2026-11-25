import { ObjectId } from "mongodb";

import {
  APPROVAL_SORT_RANK,
  MAX_PUBLIC_SEARCH_LENGTH,
  PUBLIC_SERVICE_SORTS,
  SERVICE_CATEGORIES,
  SERVICE_MODES,
} from "../config/constants.js";
import { getDb } from "../database/mongo.js";
import { ApiError } from "../utils/ApiError.js";
import { safeLimit } from "../utils/query.js";
import {
  managedServiceProjection,
  publicServiceProjection,
  toManagedService,
  toPublicService,
} from "../utils/service-response.js";

/** Unapproved or unavailable services must never leave this module. */
const PUBLIC_FILTER = { approvalStatus: "approved", isAvailable: true };

const PUBLIC_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { basePrice: 1, createdAt: -1, _id: -1 },
  price_desc: { basePrice: -1, createdAt: -1, _id: -1 },
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const servicesCollection = () => getDb().collection("services");

const toObjectId = (id) => {
  if (typeof id !== "string" || !ObjectId.isValid(id)) {
    throw ApiError.notFound("Service not found.");
  }
  return new ObjectId(id);
};

export async function listPublicServices({ category, mode, q, sort, limit } = {}) {
  const validCategory = SERVICE_CATEGORIES.includes(category) ? category : null;
  const validMode = SERVICE_MODES.includes(mode) ? mode : null;
  const search = typeof q === "string" ? q.trim().slice(0, MAX_PUBLIC_SEARCH_LENGTH) : "";
  const validSort = PUBLIC_SERVICE_SORTS.includes(sort) ? sort : "newest";

  // Search and filtering happen in MongoDB so the API result is already final.
  // Escaping the term keeps user input from being interpreted as a regex.
  const filter = {
    ...PUBLIC_FILTER,
    ...(validCategory ? { category: validCategory } : {}),
    ...(validMode ? { serviceMode: validMode } : {}),
    ...(search
      ? {
          $or: ["title", "category", "description", "technicianName"].map((field) => ({
            [field]: { $regex: escapeRegex(search), $options: "i" },
          })),
        }
      : {}),
  };

  const services = await servicesCollection()
    .find(filter, { projection: publicServiceProjection })
    .sort(PUBLIC_SORTS[validSort])
    .limit(safeLimit(limit))
    .toArray();

  return services.map(toPublicService);
}

export async function getPublicService(id) {
  const service = await servicesCollection().findOne(
    { _id: toObjectId(id), ...PUBLIC_FILTER },
    { projection: publicServiceProjection },
  );

  if (!service) {
    throw ApiError.notFound("Service not found.");
  }

  return toPublicService(service);
}

export async function listTechnicianServices(userId) {
  const services = await servicesCollection()
    .find(
      { technicianId: toObjectId(userId) },
      { projection: managedServiceProjection },
    )
    .sort({ createdAt: -1, _id: -1 })
    .toArray();

  return services.map(toManagedService);
}

export async function getTechnicianService(userId, id) {
  const service = await servicesCollection().findOne(
    { _id: toObjectId(id), technicianId: toObjectId(userId) },
    { projection: managedServiceProjection },
  );

  if (!service) {
    throw ApiError.notFound("Service not found.");
  }

  return toManagedService(service);
}

export async function createTechnicianService(userId, input, user) {
  const now = new Date();
  const document = {
    ...input,
    technicianId: toObjectId(userId),
    technicianName: user.name,
    technicianEmail: user.email,
    approvalStatus: "pending",
    isAvailable: true,
    createdAt: now,
    updatedAt: now,
  };

  const result = await servicesCollection().insertOne(document);
  return toManagedService({ ...document, _id: result.insertedId });
}

export async function updateTechnicianService(userId, id, input, user) {
  const updated = await servicesCollection().findOneAndUpdate(
    { _id: toObjectId(id), technicianId: toObjectId(userId) },
    {
      $set: {
        ...input,
        technicianName: user.name,
        technicianEmail: user.email,
        // Any content edit returns the listing to the moderation queue.
        approvalStatus: "pending",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after", projection: managedServiceProjection },
  );

  if (!updated) {
    throw ApiError.notFound("Service not found.");
  }

  return toManagedService(updated);
}

export async function setTechnicianAvailability(userId, id, isAvailable) {
  const updated = await servicesCollection().findOneAndUpdate(
    { _id: toObjectId(id), technicianId: toObjectId(userId) },
    { $set: { isAvailable, updatedAt: new Date() } },
    { returnDocument: "after", projection: managedServiceProjection },
  );

  if (!updated) {
    throw ApiError.notFound("Service not found.");
  }

  return toManagedService(updated);
}

export async function deleteTechnicianService(userId, id) {
  const result = await servicesCollection().deleteOne({
    _id: toObjectId(id),
    technicianId: toObjectId(userId),
  });

  if (result.deletedCount === 0) {
    throw ApiError.notFound("Service not found.");
  }
}

export async function listServicesForAdmin(status) {
  const services = await servicesCollection()
    .aggregate([
      { $match: status === "all" ? {} : { approvalStatus: status } },
      {
        $addFields: {
          statusRank: {
            $switch: {
              branches: Object.entries(APPROVAL_SORT_RANK).map(([value, rank]) => ({
                case: { $eq: ["$approvalStatus", value] },
                then: rank,
              })),
              default: 99,
            },
          },
        },
      },
      { $sort: { statusRank: 1, createdAt: -1, _id: -1 } },
      { $project: managedServiceProjection },
    ])
    .toArray();

  return services.map(toManagedService);
}

export async function setServiceApproval(id, approvalStatus) {
  const updated = await servicesCollection().findOneAndUpdate(
    { _id: toObjectId(id) },
    { $set: { approvalStatus, updatedAt: new Date() } },
    { returnDocument: "after", projection: managedServiceProjection },
  );

  if (!updated) {
    throw ApiError.notFound("Service not found.");
  }

  return toManagedService(updated);
}
