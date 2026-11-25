# FixMate API

Express API for the FixMate repair marketplace. It connects to MongoDB and
verifies Better Auth JWTs against the Next.js JWKS endpoint.

## Public service endpoints

These endpoints are read-only and require no authentication:

| Method | Route                  | Description                              |
| ------ | ---------------------- | ---------------------------------------- |
| `GET`  | `/api/services`        | List approved, available services         |
| `GET`  | `/api/services/:id`    | Get one approved, available service       |

Supported query parameters for the list endpoint:

- `category` — one of the seven FixMate repair categories.
- `limit` — positive integer, clamped to a maximum of 50.

Only documents with `approvalStatus: "approved"` and `isAvailable: true` are
returned. Hidden or unapproved IDs respond with `404`, and internal fields such
as `technicianEmail` are excluded from the response.

Example response:

```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "id": "665f0c2e8b9f4a0012345678",
      "title": "Split AC deep cleaning",
      "category": "AC",
      "basePrice": 2200,
      "serviceMode": "Home Visit"
    }
  ]
}
```

## Other endpoints

- `GET /api/health` — process and database health.
- `GET /api/auth/me` — authenticated user, verified from a Bearer JWT.
