import { ObjectId } from "mongodb";

import { getDb } from "../database/mongo.js";
import { ApiError } from "../utils/ApiError.js";
import { adminUserProjection, toAdminUser } from "../utils/user-response.js";

/** Better Auth stores users in the singular `user` collection. */
const usersCollection = () => getDb().collection("user");

const toUserId = (id) => {
  if (typeof id !== "string" || !ObjectId.isValid(id)) {
    throw ApiError.badRequest("Choose a valid user.");
  }
  return new ObjectId(id);
};

/** Newest accounts first, with a bounded limit supplied by the controller. */
export async function listAdminUsers(limit) {
  const users = await usersCollection()
    .find({}, { projection: adminUserProjection })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .toArray();

  return users.map(toAdminUser);
}

export async function updateUserRole(id, role, currentUserId) {
  const userId = toUserId(id);

  if (id.toLowerCase() === String(currentUserId).toLowerCase()) {
    throw ApiError.forbidden("You cannot change your own role.");
  }

  const updated = await usersCollection().findOneAndUpdate(
    { _id: userId },
    { $set: { role, updatedAt: new Date() } },
    { returnDocument: "after", projection: adminUserProjection },
  );

  if (!updated) {
    throw ApiError.notFound("User not found.");
  }

  return toAdminUser(updated);
}
