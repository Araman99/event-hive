# 🎫 Event Hive: An Event & Ticket Booking Platform

A backend API for creating community events, reserving tickets with seat-count
inventory, and managing bookings — built with Express 5, TypeScript, and PostgreSQL.

## Tech Stack

- Node.js (22.x / 24.x LTS)
- Express 5
- TypeScript (strict mode)
- PostgreSQL via the native `pg` driver (raw parameterized SQL, no ORM)
- Zod — request validation via a custom validation middleware
- bcrypt — password hashing (10 salt rounds)
- jsonwebtoken — JWT generation and verification

## Setup Instructions

### 1. Install dependencies

```bash
npm install
```

### 2. Create `.env`

```bash
cp .env.example .env
```

```
PORT=5000
DATABASE_URL=postgres://postgres:your_password@localhost:5432/event_booking
JWT_SECRET=your_super_secret_jwt_key_change_me
JWT_EXPIRES_IN=7d
```

### 3. Start the server

```bash
npm run dev      # tsx with reload
npm run build    # compile to dist/
npm start        # run the compiled build
```

The server verifies the database connection on boot and exits with a clear
message if it cannot reach it.

## API Endpoints

Every protected endpoint accepts the token in the `Authorization` header, in
**either** form:

```
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

All responses use the envelope `{ success, message, data }` on success and
`{ success, message, errors? }` on failure.

### Auth Routes

#### `POST /api/v1/auth/signup` — Register a user

Public. `role` is optional and defaults to `attendee`; only `attendee` and
`organizer` are accepted.

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

`201` → `data` contains `id, name, email, role, created_at, updated_at` (never the password).
`400` validation failure · `409` email already registered.

#### `POST /api/v1/auth/login` — Log in

Public.

```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```

`200` → `data` contains `token` and `user` (`id, name, email, role`).
`400` validation failure · `401` invalid email or password (identical message for both cases).

### Event Routes

#### `POST /api/v1/events` — Create an event

Protected · **organizer only**. `organizer_id` is taken from the JWT, never from the body.

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.0
}
```

`201` → `data.available_seats` is initialised to `total_seats`; `price` is returned as a string (`"1500.00"`).
`400` validation failure · `401` missing/invalid token · `403` caller is not an organizer.

#### `GET /api/v1/events` — List events

Public. Optional `?search=` performs a case-insensitive partial match on title **or** description. Results are ordered newest first. An empty result returns `200` with `"data": []`.

#### `GET /api/v1/events/:id` — Get a single event

Public. The response nests the organizer alongside the event's own fields.

```json
{
  "id": 1,
  "title": "…",
  "organizer_id": 1,
  "organizer": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com"
  }
}
```

`400` invalid id · `404` event not found.

#### `PATCH /api/v1/events/:id` — Update an event

Protected · **owner only**. Updatable fields: `title, description, category, date, location, total_seats, price`. At least one is required; only the fields present in the body are changed.

```json
{ "title": "TypeScript Masterclass", "total_seats": 60 }
```

**Seat adjustment** — confirmed tickets already sold are subtracted from the new total:
`available_seats = new_total_seats − sold`. If `total_seats` is absent from the body, `available_seats` is left unchanged. Changing `price` affects only future bookings; existing bookings keep their original `total_price`.

`400` validation failure / empty body / `total_seats` below tickets sold · `401` · `403` not the owner · `404` event not found.

#### `DELETE /api/v1/events/:id` — Delete an event

Protected · **owner only**. Events with confirmed bookings cannot be deleted. Cancelled bookings are removed together with the event (cascade delete).

`200` → `data` is `null`.
`400` event has confirmed bookings · `401` · `403` not the owner · `404` event not found.

### Booking Routes

#### `POST /api/v1/bookings` — Book tickets

Protected · attendee or organizer.

```json
{ "event_id": 1, "tickets_booked": 2 }
```

Checks run in order: event exists (`404`) → not your own event (`403`) → event already passed (`400`) → enough seats (`400`). `total_price` is calculated as `tickets_booked × price` and the seats are decremented atomically.

`201` → `data` contains `id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`; `status` is `"confirmed"`.
`400` validation failure / insufficient seats / event already passed · `401` · `403` organizer booking own event · `404` event not found.

#### `GET /api/v1/bookings` — List my bookings

Protected. Returns only the caller's bookings, newest first, with the event nested.

```json
{
  "id": 1,
  "event": { "id": 1, "title": "…", "date": "…", "location": "…" },
  "tickets_booked": 2,
  "total_price": "3000.00",
  "status": "confirmed",
  "created_at": "…"
}
```

An empty list returns `200` with `"data": []`. `401` missing/invalid token.

#### `PATCH /api/v1/bookings/:id/cancel` — Cancel a booking

Protected · owner of the booking. The reserved seats are returned to the event.

Checks run in order: booking exists (`404`) → you own it (`403`) → not already cancelled (`409`) → event has not passed (`400`).

`200` → `data` contains `id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`; `status` is `"cancelled"`.
`400` invalid id / event already passed · `401` · `403` booking belongs to another user · `404` booking not found · `409` already cancelled.

## Features

- JWT authentication with role-based access control (`attendee` / `organizer`)
- Every database call is a parameterized query — no user input is ever concatenated into SQL
- Zod validation through a custom middleware, returning `errors: [{ field, message }]`
- Atomic seat reservation inside a transaction with a compare-and-swap guard against overselling
- Seat re-computation on `total_seats` changes (`available = total − sold`)
- Cascade delete of an event's cancelled bookings
- Centralized error handling via a custom `AppError` class — no stack traces or raw SQL in responses
- Feature-based, layered architecture: route → controller → service → repository

## Project Structure

```
src/
├── app.ts                  # express app assembly
├── server.ts               # DB connect + listen
├── config/                 # typed environment configuration
├── db/                     # pg Pool + transaction helper
├── errors/                 # AppError
├── middleware/             # validate, auth, notFound, errorHandler
├── types/                  # Express Request augmentation
├── utils/                  # httpStatus, response helpers, asyncHandler
└── modules/
    ├── auth/               # route → controller → service → validation
    ├── events/             # route → controller → service → repository
    └── bookings/           # route → controller → service → repository
```

# Video link:

[JWT Authentication Flow](https://www.youtube.com/watch?v=HxZSnzNRIgg)
[Role-Based Authorization](https://www.youtube.com/watch?v=-X_OkY6y-JE)
