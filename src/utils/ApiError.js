/**
 * Error type that carries an HTTP status code.
 * Throw this from controllers/services so the error handler can respond correctly.
 */
export class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
  }

  static badRequest(message = "Bad request", details = null) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message = "Unauthorized") {
    return new ApiError(401, message);
  }

  static forbidden(message = "Forbidden") {
    return new ApiError(403, message);
  }

  static notFound(message = "Not found") {
    return new ApiError(404, message);
  }

  static conflict(message = "Conflict") {
    return new ApiError(409, message);
  }

  static badGateway(message = "Upstream service error") {
    return new ApiError(502, message);
  }

  static unavailable(message = "Service unavailable") {
    return new ApiError(503, message);
  }
}
