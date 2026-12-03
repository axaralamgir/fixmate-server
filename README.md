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
- `mode` — `Home Visit` or `Shop Drop-off`.
- `q` — case-insensitive search over title, category, description and
  technician name, capped at 80 characters. Regex metacharacters are escaped,
  so the term is treated as literal text.
- `sort` — `newest` (default), `price_asc` or `price_desc`. Price sorts break
  ties by newest, then by document ID, so the order is stable.
- `limit` — positive integer, clamped to a maximum of 50.

Unknown category, mode and sort values are ignored rather than passed to
MongoDB. Filtering, searching and sorting all happen in MongoDB; Express never
ships an unfiltered list for the client to filter. Only documents with
`approvalStatus: "approved"` and `isAvailable: true` are returned. Hidden or
unapproved IDs respond with `404`, and internal fields such as
`technicianEmail` are excluded from the response.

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

## Stripe checkout

Checkout is available only to signed-in customers and only for a job that is
`completed`, still `unpaid` and owned by the caller. The request body contains
only `bookingId`; the server reads `finalAmount`, currency, identity and redirect
URLs from its own data and configuration.

| Method | Route                              | Caller   | Description                         |
| ------ | ---------------------------------- | -------- | ----------------------------------- |
| `POST` | `/api/payments/checkout`           | Customer | Create a Stripe Checkout Session    |
| `GET`  | `/api/payments/verify?session_id=` | Customer | Verify and record a paid session    |
| `POST` | `/api/payments/webhook`            | Stripe   | Record completed payment events     |

A successful checkout response is `{ "success": true, "data": { "sessionId":
"...", "url": "https://checkout.stripe.com/..." } }`. Stripe receives
`bookingId`, `customerId` and `customerEmail` as metadata, and the same
idempotency key is reused for repeated requests about one booking and amount.
The success URL includes `{CHECKOUT_SESSION_ID}`; the cancel URL returns to the
booking's checkout page.

Both recording paths call the same verifier. It re-reads the session from
Stripe, checks that it is a paid `payment` session, confirms the booking and
customer metadata, compares `amount_total` and currency with the server values,
and refuses incomplete, missing or already-paid bookings. The webhook path
verifies Stripe's signature over the **raw** request body before parsing any
event data, so an unsigned or tampered payload never reaches the database.

Paid records are claimed with an atomic upsert. Partial unique indexes
(`uniq_paid_payment_per_booking` and `uniq_stripe_checkout_session`) make the
success redirect and the webhook idempotent, even if they race or replay.

Required environment variables are `STRIPE_SECRET_KEY` and
`STRIPE_WEBHOOK_SECRET`; `STRIPE_CURRENCY` defaults to `bdt`. Use Stripe test
mode keys during development. Optional `STRIPE_API_HOST`, `STRIPE_API_PORT` and
`STRIPE_API_PROTOCOL` overrides exist only for pointing the SDK at a local mock
API in automated tests and are not needed in production.

## Assignment challenge verification

`npm run verify:challenges` in `client/` re-runs the four assignment challenges
as 34 checks against the running local or deployed stack. It signs in as the
seeded roles, creates one temporary `demo.customer3` booking through the API,
drives it through the full status pipeline and deletes it with its payments in a
cleanup step; database counts are verified unchanged. The production run paces
the seeded sign-ins to respect Better Auth's three-per-ten-seconds limit. All 34
checks passed against both stacks.

- Challenge 1: category, mode, text search, both price orders, newest sort,
  limit clamping and literal-regex handling were tested through
  `GET /api/services`.
- Challenge 2: missing/invalid tokens returned `401`; wrong roles returned
  `403`; owner-scoped reads and writes returned `404`; client-supplied identity
  fields were ignored.
- Challenge 3: skipped and repeated transitions returned `400`, owner-scoped
  technician actions succeeded only in order, and checkout rejected unfinished,
  already-paid and wrong-owner bookings. Client-supplied status, payment status,
  amount, currency and identity were ignored on creation.
- Challenge 4: missing and invalid signatures returned `400`, rejected webhook
  requests created no payment records, and the temporary booking cleanup left
  database counts unchanged.

The webhook signing and idempotency code was verified with Stripe's SDK and a
local mock, then again in real test mode using `stripe listen --forward-to
http://localhost:5000/api/payments/webhook`. A real Checkout Session for the
seeded completed-unpaid booking produced one payment document, updated the
booking to `paid`, and the forwarded `checkout.session.completed` event returned
`200`. Replaying that live event with `stripe events resend` also returned `200`
and left exactly one payment for the booking.

In Phase 12 the production endpoint is registered in Stripe test mode at
`https://fixmate-api-uan2.onrender.com/api/payments/webhook` for
`checkout.session.completed` and `checkout.session.async_payment_succeeded`, and
its signing secret is stored only in Render's `STRIPE_WEBHOOK_SECRET`. A real
deployed checkout produced one payment for booking `6b10b8c89606913e795b4f5a`;
replaying that event through Stripe returned `200` and left the payment count
unchanged.

## Phase 11 API QA

A temporary harness exercised the running API with seeded user tokens and
removed its own signup account afterward. All 20 checks passed:

- Public query normalization, price sorting, limit clamping, hidden-service
  `404` and literal search handling.
- Missing or malformed bearer tokens returned `401`; wrong roles returned `403`;
  another user's service or booking returned `404`.
- Service, booking, approval, availability, profile, role and upload validation
  rejected bad fields with `400` and field-level details.
- Public signup rejected weak passwords and a self-granted admin role; the API
  always reloaded the live role from MongoDB.
- Duplicate active bookings returned `409`; skipped or repeated status
  transitions returned `400`; clients could not set identity, status, payment
  status, amount or currency.

Stripe QA ran against a local Stripe SDK mock on a second Express instance and
passed eight checks: server-owned amount/identity, unpaid verification rejection,
cancel page, paid verification with exactly one payment document, idempotent
re-verification, checkout role/ownership guards, signed webhook replay with no
duplicate payment, and rejection of bad signatures, amounts and customers.

A real Stripe test-mode checkout was also completed against the default local
stack. The seeded `demo.customer2` completed-unpaid refrigerator booking paid
BDT 4,500 with test card `4242 4242 4242 4242`; the success page confirmed the
payment, the Stripe CLI forwarded `checkout.session.completed` with `200`, and
the database held one payment for that booking with `paymentStatus: "paid"`.
The admin transactions view listed the same payment. Those test-mode values stay
only in `server/.env`; the production webhook endpoint was registered in Phase 12
as described above.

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

These endpoints only read the `payments` collection; payment records are created
by the verified Stripe checkout and webhook flows above. `GET /api/payments/mine`
derives customer ownership from the token.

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
