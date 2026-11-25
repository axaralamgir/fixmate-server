import { ObjectId } from "mongodb";

import { SERVICE_CATEGORIES } from "../config/constants.js";
import { getDb } from "../database/mongo.js";
import { ApiError } from "../utils/ApiError.js";
import { safeLimit } from "../utils/query.js";
import { publicServiceProjection, toPublicService } from "../utils/service-response.js";

/** Unapproved or unavailable services must never leave this module. */
const PUBLIC_FILTER = { approvalStatus: "approved", isAvailable: true };

export async function listPublicServices({ category, limit } = {}) {
  const validCategory = SERVICE_CATEGORIES.includes(category) ? category : null;

  const filter = {
    ...PUBLIC_FILTER,
    ...(validCategory ? { category: validCategory } : {}),
  };

  const services = await getDb()
    .collection("services")
    .find(filter, { projection: publicServiceProjection })
    .sort({ createdAt: -1, _id: -1 })
    .limit(safeLimit(limit))
    .toArray();

  return services.map(toPublicService);
}

export async function getPublicService(id) {
  if (typeof id !== "string" || !ObjectId.isValid(id)) {
    throw ApiError.notFound("Service not found.");
  }

  const service = await getDb()
    .collection("services")
    .findOne({ _id: new ObjectId(id), ...PUBLIC_FILTER }, { projection: publicServiceProjection });

  if (!service) {
    throw ApiError.notFound("Service not found.");
  }

  return toPublicService(service);
}
