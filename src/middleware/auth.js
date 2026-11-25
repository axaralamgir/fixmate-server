import { createRemoteJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";

import { env } from "../config/env.js";
import { getDb } from "../database/mongo.js";
import { ApiError } from "../utils/ApiError.js";

/**
 * Better Auth signs tokens with its own key pair and publishes the public
 * keys at /api/auth/jwks. We verify against JWKS — never with a shared secret —
 * and then load the live user record so a role change takes effect immediately.
 */
const JWKS = createRemoteJWKSet(new URL(env.betterAuthJwksUrl), {
  cacheMaxAge: 10 * 60 * 1000,
  cooldownDuration: 30 * 1000,
});

const bearerToken = (req) => {
  const header = req.get("authorization") || "";
  const [scheme, token, ...rest] = header.trim().split(/\s+/);

  if (!/^Bearer$/i.test(scheme) || !token || rest.length > 0) {
    throw ApiError.unauthorized("A Bearer token is required.");
  }

  return token;
};

export async function verifyToken(req, _res, next) {
  try {
    const token = bearerToken(req);

    const { payload } = await jwtVerify(token, JWKS, {
      issuer: env.betterAuthUrl,
      audience: env.betterAuthUrl,
    });

    // definePayload puts the user id in `id`; `sub` is the standard fallback.
    const userId = payload.id || payload.sub;
    if (typeof userId !== "string" || !userId) {
      throw ApiError.unauthorized("Token does not identify a user.");
    }

    const user = await getDb()
      .collection("user")
      .findOne(
        { _id: ObjectId.isValid(userId) ? new ObjectId(userId) : userId },
        { projection: { password: 0 } },
      );

    if (!user) {
      throw ApiError.unauthorized("This account no longer exists.");
    }

    // Only server-owned values are exposed to controllers. Role and identity
    // from the token are never trusted over the stored user record.
    req.auth = {
      token,
      claims: payload,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        image: user.image || null,
        role: user.role || "customer",
      },
    };

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error);
    }

    return next(ApiError.unauthorized("Invalid or expired token."));
  }
}

/** Factory used by every protected route: requireRole("admin", "technician"). */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.auth?.user) {
    return next(ApiError.unauthorized("Authentication required."));
  }

  if (!roles.includes(req.auth.user.role)) {
    return next(ApiError.forbidden("You do not have permission to do that."));
  }

  return next();
};

export const verifyCustomer = requireRole("customer");
export const verifyTechnician = requireRole("technician");
export const verifyAdmin = requireRole("admin");
