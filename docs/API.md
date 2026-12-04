# REST API

The Express API in [`server/`](../server/). Routes are in [`server/routes/`](../server/routes/),
request validation in [`server/validation/`](../server/validation/) and error responses in
[`server/middleware/errorHandler.js`](../server/middleware/errorHandler.js). This page
describes exactly what those files do.

## Conventions

- **Base path:** `/api`. In development the frontend calls `/api/...` on port 5173 and Vite
  forwards it to the API on port 3000, so both `http://localhost:5173/api/...` and
  `http://localhost:3000/api/...` work.
- **Bodies:** JSON, with `Content-Type: application/json`, at most 100 kB.
- **Authentication:** task routes need `Authorization: Bearer <token>`, using the token returned
  by `POST /api/users/login`. Tokens are HS256 JWTs with the payload `{ "userId": "<id>" }`, and
  they expire after 1 hour ([`server/middleware/auth.js`](../server/middleware/auth.js)). There
  is no refresh endpoint.
- **Ids:** users and tasks have random UUIDs (`crypto.randomUUID()`).
- **Dates:** `deadline` and `startDate` are `YYYY-MM-DD` strings. They must be real calendar
  dates, so `2026-02-30` is rejected. "Today" means today in the server's local time zone.
  `createdAt` and `updatedAt` are ISO 8601 timestamps.

### Error responses

Every error has the same shape:

```json
{ "error": "human-readable summary" }
```

A field validation error (400) also has `details`, which maps each invalid field to its message.
`error` is all the messages joined with `". "`:

```json
{
  "error": "title is required. deadline must be a real date in YYYY-MM-DD format",
  "details": {
    "title": "title is required",
    "deadline": "deadline must be a real date in YYYY-MM-DD format"
  }
}
```

These errors can come from any route:

| Status | `error` | When |
|---|---|---|
| 400 | `Request body is not valid JSON` | The body has a JSON content type but cannot be parsed |
| 400 | `Request body must be a JSON object` | A route that reads the body got no body, a non-JSON body, `null`, an array or a primitive |
| 413 | `Request body is too large` | The body is over 100 kB |
| 4xx | `Bad request` | Any other client error raised by the JSON body parser, which keeps its own status |
| 401 | `Authentication required` | Task route: no `Authorization` header, or it is not `Bearer <token>` |
| 401 | `Invalid or expired token` | Task route: bad signature, expired, not HS256, the payload has no string `userId`, or that user no longer exists (for example after the database was wiped) |
| 404 | `Not found` | No route matches the method and path |
| 500 | `Internal server error` | Any unexpected error. No details are sent; the error is logged on the server |

## Endpoints

| Method | Path | Auth | Success |
|---|---|---|---|
| `GET` | `/` | No | 200, the plain text `Study Planner API running` |
| `POST` | [`/api/users/register`](#post-apiusersregister) | No | 201 |
| `POST` | [`/api/users/login`](#post-apiuserslogin) | No | 200 |
| `GET` | [`/api/tasks`](#get-apitasks) | Yes | 200 (or 304) |
| `GET` | [`/api/tasks/:id`](#get-apitasksid) | Yes | 200 |
| `POST` | [`/api/tasks`](#post-apitasks) | Yes | 201 |
| `PUT` | [`/api/tasks/:id`](#put-apitasksid) | Yes | 200 |
| `PATCH` | [`/api/tasks/:id/status`](#patch-apitasksidstatus) | Yes | 200 |
| `DELETE` | [`/api/tasks/:id`](#delete-apitasksid) | Yes | 204 |

### `POST /api/users/register`

Creates an account. Source: [`routes/users.js`](../server/routes/users.js),
[`validation/userValidation.js`](../server/validation/userValidation.js).

Request body:

| Field | Rules |
|---|---|
| `username` | String, 3 to 30 characters after trimming. Stored trimmed. Case-sensitive (`Alice` and `alice` are different accounts) |
| `password` | String, at least 8 characters and at most 72 bytes in UTF-8 (bcrypt's limit). Stored as a bcrypt hash (10 rounds) |

Other fields are ignored.

| Status | Body |
|---|---|
| 201 | `{ "id": "<uuid>", "username": "<trimmed username>" }`. The response never contains the password hash |
| 400 | Validation error with `details.username` and/or `details.password` |
| 409 | `{ "error": "Username is already taken" }`. Enforced by a unique index on `username` |

Registering does not log the user in. The client calls login afterwards.

### `POST /api/users/login`

Request body:

| Field | Rules |
|---|---|
| `username` | Non-empty string. Trimmed before the lookup |
| `password` | Non-empty string of at most 72 bytes |

Login checks only the shape of the fields, not the registration length rules. Non-string
values such as `{"$gt": ""}` are rejected with 400.

| Status | Body |
|---|---|
| 200 | `{ "token": "<jwt>" }` |
| 400 | Validation error with `details.username` and/or `details.password` |
| 401 | `{ "error": "Invalid username or password" }`, the same for an unknown user and a wrong password |
| 429 | `{ "error": "Too many login attempts, please try again later" }` |

**Rate limit:** 10 requests per IP address in a 15-minute window, counting successful logins too
([`app.js`](../server/app.js), [`config.js`](../server/config.js)). The response carries the
`RateLimit` and `RateLimit-Policy` headers (IETF draft 8). The counts are kept in memory, so
restarting the API clears them. The limit is off when `NODE_ENV=test`.

### `GET /api/tasks`

Lists the caller's tasks, sorted by `deadline` ascending. Source:
[`routes/tasks.js`](../server/routes/tasks.js), `validateFilters` in
[`validation/taskValidation.js`](../server/validation/taskValidation.js).

Optional query parameters, each matched exactly:

| Parameter | Allowed values |
|---|---|
| `status` | `not-started`, `underway`, `completed` |
| `priority` | `low`, `medium`, `high` |
| `module` | Any string of up to 100 characters (trimmed) |

- An empty value (`?status=`) counts as no filter.
- Unknown parameters are ignored. The query parser is Express's `simple` parser, so bracket
  syntax such as `?status[$ne]=x` is just an unknown parameter, not an object.
- A repeated parameter (`?status=a&status=b`) gets a 400 with `"status must be a single value"`.
- The results always belong to the caller. A `userId` parameter is ignored.

The frontend always calls this endpoint without filters and filters on the client; see
[ARCHITECTURE.md](ARCHITECTURE.md#where-each-concern-lives).

| Status | Body |
|---|---|
| 200 | Array of [task objects](#task-object) (possibly empty) |
| 304 | Empty, when the request's `If-None-Match` matches the current list's ETag |
| 400 | Validation error for an invalid or repeated filter value |

Response headers: `Cache-Control: private, no-cache`, `Vary: Authorization` and an `ETag`
(added by Express). A browser therefore revalidates on every request, gets an empty 304 when
the list has not changed, and never shares a cached list between tokens.

### `GET /api/tasks/:id`

| Status | Body |
|---|---|
| 200 | The [task object](#task-object) |
| 404 | `{ "error": "Task not found" }`, both when the task does not exist and when it belongs to another user |

### `POST /api/tasks`

Creates a task owned by the caller. The body is checked by `validateTask`; see
[Task fields](#task-fields).

- `title` and `deadline` are required.
- `deadline` cannot be before today.
- `startDate`, if given, cannot be after `deadline`.
- Fields that are not sent get their defaults.
- Fields not on the allowlist are dropped, including `_id`, `userId`, `createdAt` and `updatedAt`.

| Status | Body |
|---|---|
| 201 | The stored [task object](#task-object), with defaults filled in, `userId` set from the token and new `_id`, `createdAt` and `updatedAt` |
| 400 | Validation error. Every invalid field is reported at once in `details` |

### `PUT /api/tasks/:id`

A partial update: only the fields sent are changed.

1. The task is looked up first. If it does not exist or is not the caller's, the response is 404,
   whatever the body contains.
2. Each field that was sent is validated with the same rules as on create. Fields not on the
   allowlist are dropped.
3. The past-deadline rule applies only when `deadline` changes. An overdue task can still have its
   other fields edited, but its deadline cannot be moved to another past date.
4. The rule that `startDate` cannot be after `deadline` is checked against the result: the stored
   values merged with the incoming ones.
5. A body with no allowlisted fields at all, for example `{}` or only unknown keys, is a 400.

| Status | Body |
|---|---|
| 200 | The full updated [task object](#task-object), with a new `updatedAt` |
| 400 | Validation error with `details`, or `{ "error": "Request must include at least one of: title, module, description, notes, priority, status, estimatedHours, actualHours, tags, deadline, startDate" }` |
| 404 | `{ "error": "Task not found" }` |

### `PATCH /api/tasks/:id/status`

Changes only the status. Body: `{ "status": "not-started" | "underway" | "completed" }`. Other
fields in the body are ignored. The status is validated before the task is looked up, so an
invalid status gets a 400 even for a task the caller cannot see.

| Status | Body |
|---|---|
| 200 | The full updated [task object](#task-object) |
| 400 | Validation error with `details.status` |
| 404 | `{ "error": "Task not found" }` |

### `DELETE /api/tasks/:id`

| Status | Body |
|---|---|
| 204 | Empty |
| 404 | `{ "error": "Task not found" }` |

## Task object

```json
{
  "_id": "3f1c2a4e-…",
  "userId": "9b0d…",
  "title": "Write coursework report",
  "module": "Front-End Web Development",
  "description": "Explain architecture and state management",
  "notes": "",
  "priority": "high",
  "status": "not-started",
  "estimatedHours": 8,
  "actualHours": 0,
  "tags": ["report"],
  "startDate": "2026-12-07",
  "deadline": "2026-12-17",
  "createdAt": "2026-12-01T10:00:00.000Z",
  "updatedAt": "2026-12-01T10:00:00.000Z"
}
```

`_id`, `userId`, `createdAt` and `updatedAt` are set by the server and cannot be written by a
client.

### Task fields

The allowlist is `FIELD_CHECKS` in
[`validation/taskValidation.js`](../server/validation/taskValidation.js). Text fields are
trimmed before their length is checked and before they are stored.

| Field | Type and rules | Default on create |
|---|---|---|
| `title` | String, 1 to 100 characters after trimming | Required |
| `deadline` | Real date, `YYYY-MM-DD`; not before today when created or changed | Required |
| `module` | String, up to 100 characters | `"General"` |
| `description` | String, up to 1000 characters | `""` |
| `notes` | String, up to 2000 characters | `""` |
| `priority` | `low`, `medium` or `high` | `"medium"` |
| `status` | `not-started`, `underway` or `completed` | `"not-started"` |
| `estimatedHours` | Finite number from 0 to 1000 | `0` |
| `actualHours` | Finite number from 0 to 1000 | `0` |
| `tags` | Array of up to 10 strings, each 1 to 30 characters after trimming | `[]` |
| `startDate` | Real date `YYYY-MM-DD`, or `null`; not after `deadline`; may be in the past | `null` |

Validation is by presence, not truthiness: `""`, `0` and `null` are checked like any other
value, so `"priority": ""` is a 400 rather than being skipped.

## Examples

```bash
# Log in as the demo user
curl -s -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"password123"}'
# -> {"token":"eyJhbGciOiJIUzI1NiIs..."}

# Create a task (replace TOKEN and pick a future deadline)
curl -s -X POST http://localhost:3000/api/tasks \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Revise chapter 4","module":"Databases","deadline":"2026-12-20"}'
# -> 201 with the stored task

# List only completed tasks
curl -s "http://localhost:3000/api/tasks?status=completed" -H "Authorization: Bearer TOKEN"
```
