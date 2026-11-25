import { ObjectId } from "mongodb";

import {
  APPROVAL_SORT_RANK,
  SERVICE_CATEGORIES,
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

const servicesCollection = () => getDb().collection("services");

const toObjectId = (id) => {
  if (typeof id !== "string" || !ObjectId.isValid(id)) {
    throw ApiError.notFound("Service not found.");
  }
  return new ObjectId(id);
};

export async function listPublicServices({ category, limit } = {}) {
  const validCategory = SERVICE_CATEGORIES.includes(category) ? category : null;

  const filter = {
    ...PUBLIC_FILTER,
    ...(validCategory ? { category: validCategory } : {}),
  };

  const services = await servicesCollection()
    .find(filter, { projection: publicServiceProjection })
    .sort({ createdAt: -1, _id: -1 })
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
