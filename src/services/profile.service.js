import { ObjectId } from "mongodb";

import { getDb } from "../database/mongo.js";
import { ApiError } from "../utils/ApiError.js";
import { profileUserProjection, toProfileUser } from "../utils/user-response.js";

/** Update only validated profile fields on the authenticated Better Auth user. */
export async function updateProfile(userId, input) {
  if (typeof userId !== "string" || !ObjectId.isValid(userId)) {
    throw ApiError.unauthorized("Authentication required.");
  }

  const updated = await getDb()
    .collection("user")
    .findOneAndUpdate(
      { _id: new ObjectId(userId) },
      { $set: { ...input, updatedAt: new Date() } },
      { returnDocument: "after", projection: profileUserProjection },
    );

  if (!updated) {
    throw ApiError.notFound("User not found.");
  }

  return toProfileUser(updated);
}
