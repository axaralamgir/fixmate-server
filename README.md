# FixMate API

Express API for the FixMate repair marketplace. It connects to MongoDB and
verifies Better Auth JWTs against the Next.js JWKS endpoint.

All protected routes expect `Authorization: Bearer <token>`. The token is issued
by `GET /api/auth/token` in the Next.js app; Express verifies it and reloads the
live user role from MongoDB before checking permissions.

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

## Technician service management

Technician routes are scoped to the authenticated user's own listings. A valid
token for another technician cannot read, edit, toggle or delete someone else's
service; those requests return `404`.

| Method   | Route                                        | Description                       |
| -------- | -------------------------------------------- | --------------------------------- |
| `POST`   | `/api/services`                              | Create a pending service          |
| `GET`    | `/api/services/technician/mine`              | List the caller's services        |
| `GET`    | `/api/services/technician/mine/:id`          | Get one of the caller's services  |
| `PATCH`  | `/api/services/technician/mine/:id`          | Edit a service                    |
| `PATCH`  | `/api/services/technician/mine/:id/availability` | Toggle availability          |
| `DELETE` | `/api/services/technician/mine/:id`          | Delete a service                  |

Create/edit JSON fields:

- `title` (3–100 characters), `description` (20–1000 characters)
- `category` — one of `SERVICE_CATEGORIES`
- `basePrice` — a positive number
- `estimatedDuration` (2–80 characters), `serviceArea` (2–120 characters)
- `serviceMode` — `Home Visit` or `Shop Drop-off`
- `image` — an HTTP(S) URL returned by the upload endpoint

`technicianName`, `technicianEmail`, `approvalStatus`, `isAvailable` and
ownership are always assigned server-side. New and edited listings return to
`approvalStatus: "pending"`. Availability toggles do not change approval status.

## Admin moderation

| Method | Route                            | Description                                |
| ------ | -------------------------------- | ------------------------------------------ |
| `GET`  | `/api/services/admin?status=...` | List all services; pending items come first |
| `PATCH`| `/api/services/admin/:id/approval` | Approve or reject a service               |

`status` accepts `pending`, `approved`, `rejected` or `all`. Approval requests
send `{ "approvalStatus": "approved" | "rejected" }`. Only approved and
available services are visible through the public endpoints. After a successful
visibility change, Express asks the Next.js app to expire its cached `services`
tag using `REVALIDATE_SECRET`.

## Customer booking requests

All booking routes require a verified token; the customer routes below also
require the **customer** role. The service ID must point to a service that is
both approved and available; the server copies the service and technician
details into the booking so later listing edits cannot rewrite a customer's
request history.

| Method  | Route                              | Description                       |
| ------- | ---------------------------------- | --------------------------------- |
| `POST`  | `/api/bookings`                    | Create a repair request           |
| `GET`   | `/api/bookings/mine`               | List the caller's bookings        |
| `PATCH` | `/api/bookings/mine/:id/cancel`    | Cancel a `requested` booking      |

Create JSON fields:

- `serviceId` — ID of an approved, available service
- `phone` (7–30 characters), `address` (5–200 characters)
- `preferredDate` — `YYYY-MM-DD`, today or later
- `problemDescription` (20–1000 characters)

`customerId`, `customerName`, `customerEmail`, service/technician snapshots,
`status: "requested"` and `paymentStatus: "unpaid"` are always assigned by the
server. `finalAmount` is `null` until a technician completes the job. A customer
can have only one active (`requested`, `accepted` or `in-progress`) booking per
service; duplicates return `409`. Cancellation is allowed only while status is
`requested`, and ownership is enforced on every query.

## Technician job transitions

These routes require the **technician** role. Each action maps to exactly one
server-authoritative status change, so a client cannot choose an arbitrary
status.

| Method  | Route                                       | Allowed source status |
| ------- | ------------------------------------------- | --------------------- |
| `PATCH` | `/api/bookings/technician/:id/accept`       | `requested`           |
| `PATCH` | `/api/bookings/technician/:id/reject`       | `requested`           |
| `PATCH` | `/api/bookings/technician/:id/in-progress`  | `accepted`            |
| `PATCH` | `/api/bookings/technician/:id/complete`     | `in-progress`         |

Completion requires `{ "finalAmount": 3200.5 }`: a finite number greater than
zero, at most `1,000,000`, rounded to two decimals. It is the only monetary
value accepted from a technician and is written only on completion. Status,
ownership and payment status sent in the body are ignored.

Every transition is one atomic `findOneAndUpdate` whose filter contains the
verified technician's `_id` and the exact source status. Another technician's
job is indistinguishable from a missing booking (`404`); repeated, skipped or
terminal transitions return `400`. `rejected`, `cancelled` and `completed` are
terminal, so they also free the customer's active-request slot.

## Role dashboards and profile

All user-management, dashboard and profile routes require a verified token.
Identity and ownership always come from the JWT and the live Mongo user record,
never from query strings or request bodies.

### Admin user management

| Method  | Route                          | Description                      |
| ------- | ------------------------------ | -------------------------------- |
| `GET`   | `/api/admin/users`             | List accounts, newest first      |
| `PATCH` | `/api/admin/users/:id/role`    | Change another user's role       |

`GET /api/admin/users` returns a bounded list (default 50, maximum 100) with
`id`, `name`, `email`, `image`, `role`, `phone`, `area`, `bio` and `createdAt`;
passwords are never projected. Role changes accept only
`customer | technician | admin`. An admin cannot change their own role and
receives `403` with `You cannot change your own role.`

### Dashboard bookings

| Method | Route                       | Role       | Description                         |
| ------ | --------------------------- | ---------- | ----------------------------------- |
| `GET`  | `/api/bookings/technician`  | Technician | Bookings assigned to the caller     |
| `GET`  | `/api/bookings/admin`       | Admin      | All bookings                        |

Both accept `?status=all` or one booking status. `technicianId` is taken from
the verified token, so a client cannot request another technician's jobs. These
views are read-only; use the technician transition routes above to change a job.
Booking responses expose `finalAmount` alongside the original `amount`.

### Payment views

| Method | Route              | Role     | Description                         |
| ------ | ------------------ | -------- | ----------------------------------- |
| `GET`  | `/api/payments/mine`   | Customer | The caller's payment history        |
| `GET`  | `/api/payments/admin`  | Admin    | All payments and `totalRevenue`     |

These endpoints only read the `payments` collection; no payment is created or
marked paid. `GET /api/payments/mine` derives customer ownership from the token.

### Profile

| Method  | Route         | Description                                   |
| ------- | ------------- | --------------------------------------------- |
| `PATCH` | `/api/profile` | Update the caller's allowlisted profile fields |

Allowed fields are `name`, `phone`, `area`, `bio` and `image` (or `null` to clear
the avatar). Any attempt to send `role`, `email`, `password`, `approvalStatus` or
another field returns `400`. Updates target the Better Auth `user` document by
the token's user ID and exclude password fields from the response.

## Image upload

| Method | Route                  | Description                                |
| ------ | ---------------------- | ------------------------------------------ |
| `POST` | `/api/uploads/image`   | Upload one image to ImgBB (any signed-in role) |

Send multipart form data with the file in an `image` field. JPG, PNG, WEBP and
GIF files up to 5 MB are accepted. `IMGBB_API_KEY` stays on the server; the
response contains only public display fields.

## Other endpoints

- `GET /api/health` — process and database health.
- `GET /api/auth/me` — authenticated user, verified from a Bearer JWT.
