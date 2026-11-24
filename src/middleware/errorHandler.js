import { ApiError } from "../utils/ApiError.js";
import { isProduction } from "../config/env.js";

export const notFound = (req, _res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (error, _req, res, _next) => {
  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) {
    console.error("[error]", error);
  }

  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 && isProduction
        ? "Internal server error"
        : error.message || "Internal server error",
    ...(error.details ? { details: error.details } : {}),
    ...(isProduction ? {} : { stack: error.stack }),
  });
};
