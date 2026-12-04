# Security fixes to the starter API

This page lists the security and robustness problems in the original starter API and how each was
fixed. The starter is commit `36c467e` ("first commit"). Most fixes are in commit `6e61c28`; the
task-list caching headers came later, with polling. To see the starter version of a file, run:

```bash
git show 36c467e:server/routes/tasks.js
```

Bug numbers 1 to 10 match the comments in the regression tests in [`server/test/`](../server/test/).
All of these tests run with `npm test`; see [TESTING.md](TESTING.md).

## Numbered bugs

| # | Problem in the starter | Fix | Regression tests |
|---|---|---|---|
| 1 | **Tasks were saved without an owner.** `POST /api/tasks` stored `userId: req.userId`, but the starter's `authenticate` set `req.user`, so every new task got `userId: undefined` and never appeared in the creator's list | `authenticate` sets `req.userId` from the verified token, and the model always writes that as the owner. A `userId` in the body is not on the allowlist and is dropped ([`middleware/auth.js`](../server/middleware/auth.js), [`models/taskModel.js`](../server/models/taskModel.js)) | [`ownership.test.js`](../server/test/ownership.test.js): "saves a new task with the logged-in user as owner", "ignores a userId sent in the body" |
| 2 | **No ownership checks.** `PUT`, `DELETE` and `PATCH .../status` matched on `_id` alone, so any user who knew a task id could change or delete another user's task. They also answered success for ids that did not exist | Every model query includes `{ _id, userId }`. A task that is missing and a task owned by someone else get the same 404 `Task not found`. There is also a new `GET /api/tasks/:id`, scoped the same way | [`ownership.test.js`](../server/test/ownership.test.js): "returns 404 when another user reads, edits, deletes or changes status", "gives the same 404 for a task that does not exist", "only lists the caller's own tasks" |
| 3 | **`PATCH /api/tasks/:id/status` had no authentication** | `router.use(authenticate)` protects every task route ([`routes/tasks.js`](../server/routes/tasks.js)) | [`ownership.test.js`](../server/test/ownership.test.js): "requires a token on every task route, including PATCH status"; [`crash.test.js`](../server/test/crash.test.js): "PATCH status without a token" |
| 4 | **Malformed requests crashed the process.** Async handlers under Express 4 had no error handling, so a thrown error became an unhandled promise rejection and Node exited. Examples: login or register with no password (`bcrypt` throws on `undefined`), an invalid status on `PATCH`, an invalid priority on `PUT` | Express 5, which passes rejected promises from handlers to the error middleware. A central [`errorHandler`](../server/middleware/errorHandler.js) maps known errors to 4xx and anything else to a generic 500. Every route validates its body before using it, and [`validation/body.js`](../server/validation/body.js) rejects missing and non-object bodies | [`crash.test.js`](../server/test/crash.test.js): runs the real `server.js` in a child process, sends 9 malformed requests and checks after each that the process is still up and the response has no stack trace; [`missing-body.test.js`](../server/test/missing-body.test.js) |
| 5 | **NoSQL operator injection on login.** `req.body.username` went straight into `userDB.findOne({ username })`, so `{"username": {"$gt": ""}}` matched the first user in the database | `validateLogin` and `validateRegistration` require strings, so an object is a 400 before any query ([`validation/userValidation.js`](../server/validation/userValidation.js)) | [`auth.test.js`](../server/test/auth.test.js): "rejects {"$gt":"t","$lt":"u"} as a username even with the right password", "rejects username … with 400"; [`crash.test.js`](../server/test/crash.test.js): `$regex` login |
| 6 | **Impossible and past dates were accepted.** `deadline` was stored as sent, with no check | `isRealDate` rejects dates that are not real (for example `2026-02-30`) and anything not in `YYYY-MM-DD` format ([`validation/dates.js`](../server/validation/dates.js)). A new or changed deadline cannot be in the past, and `startDate` cannot be after the deadline, checked against the merged stored and incoming values on `PUT` | [`dates.test.js`](../server/test/dates.test.js) (29 tests) |
| 7 | **Mass assignment on update.** `PUT` spread the whole body into `$set`, removing only `_id`, `userId` and `createdAt`, so any other field could be written. Values were checked by truthiness, so `""` skipped validation | An allowlist (`FIELD_CHECKS`) with a type and range check for every writable field. Only allowlisted fields reach the database. Checks are by presence, so `""` and `0` are validated ([`validation/taskValidation.js`](../server/validation/taskValidation.js)) | [`validation.test.js`](../server/test/validation.test.js): "ignores protected and unknown fields on PUT (mass assignment)", "rejects empty-string priority and status on PUT" and 25 more |
| 8 | **Registration returned the password hash** and accepted any input. The duplicate check was a separate find-then-insert, so two simultaneous requests could both pass it | The response is `{ id, username }` only. Username must be 3 to 30 characters and password 8 characters to 72 bytes. A unique index on `username` rejects duplicates atomically, returning 409 ([`models/userModel.js`](../server/models/userModel.js), [`db/database.js`](../server/db/database.js)) | [`auth.test.js`](../server/test/auth.test.js): "returns 201 with only id and username, never the password hash", "returns 409 for a duplicate username", 11 invalid-input cases |
| 9 | **Token handling.** The secret `"supersecretkey"` was hard-coded in two files. The raw token was read from `Authorization` without the `Bearer` scheme. An invalid token got a 400, not a 401. Allowed algorithms were not pinned, and the payload was not checked | One secret from [`config.js`](../server/config.js) (`JWT_SECRET`), which the server refuses to start without when `NODE_ENV=production`. Only `Bearer <token>` is accepted, verification allows only HS256, the payload must have a string `userId`, and every failure is a 401 | [`auth.test.js`](../server/test/auth.test.js): "signs tokens with the secret from config, not a hard-coded one", 401 for 9 bad headers (raw token, wrong scheme, garbage, other secret, expired, no `userId`, numeric `userId`, `alg: none`) |
| 10 | **Filters were ignored, and database paths depended on the working directory.** `GET /api/tasks` never passed the query to the model. The NeDB files were opened as `./db/tasks.db`, relative to wherever `node` was started | `validateFilters` accepts only single string values for `module`, `status` and `priority`. Express's `simple` query parser is pinned, so bracket syntax cannot become an object. Database paths are resolved from the module's own folder ([`db/database.js`](../server/db/database.js)) | [`filters.test.js`](../server/test/filters.test.js): "does not turn bracket syntax into database operators", "cannot be used to read another user's tasks", "does not depend on the working directory" |

## Other changes

| Problem in the starter | Fix | Regression tests |
|---|---|---|
| `server/db/users.db` and `tasks.db` were committed, including bcrypt password hashes | The files were removed from git and are ignored (root [`.gitignore`](../.gitignore)). On first start with no users the server creates the demo account and tasks ([`db/demoData.js`](../server/db/demoData.js)) | [`demo-data.test.js`](../server/test/demo-data.test.js), [`demo-data-existing.test.js`](../server/test/demo-data-existing.test.js) |
| `npm run seed` ran `taskDB.remove({}, { multi: true })`, deleting every user's tasks | `resetDemoData` replaces only the demo user's tasks | [`demo-data-existing.test.js`](../server/test/demo-data-existing.test.js): "creates the demo user and tasks and leaves another user's tasks alone" |
| Error responses sent `err.message` with a 500, exposing internal error text | Unexpected errors get `{ "error": "Internal server error" }` and are logged on the server only | [`crash.test.js`](../server/test/crash.test.js): every case asserts no stack trace, `node_modules` path or `TypeError` text in the response |
| No limit on login attempts | 10 login requests per IP per 15 minutes, then 429 ([`app.js`](../server/app.js)) | [`auth.test.js`](../server/test/auth.test.js): "returns 429 after too many attempts" |
| Login for an unknown username returned without running bcrypt, so response time showed whether a username existed | An unknown user is compared against a dummy hash, and both failures return the same 401 message ([`routes/users.js`](../server/routes/users.js)) | [`auth.test.js`](../server/test/auth.test.js): "gives the same 401 for a wrong password and an unknown user" (checks the response, not the timing) |
| `cors()` allowed every origin | Only the origins in `CORS_ORIGIN` are allowed (default `http://localhost:5173`) | None |
| Express advertised itself with `X-Powered-By` | Disabled with `app.disable("x-powered-by")` | None |
| JSON body size relied on the parser's default | The limit is set explicitly to 100 kB; larger bodies get 413 | [`crash.test.js`](../server/test/crash.test.js): "a body over the size limit" |
| (Added with polling) The task list could be cached | `GET /api/tasks` sends `Cache-Control: private, no-cache` and `Vary: Authorization`, so a cached list is never served to another token | [`caching.test.js`](../server/test/caching.test.js): "never answers 304 to another user holding the first user's ETag" |

The starter frontend also sent the raw token, without `Bearer`, to a hard-coded
`http://localhost:3000/api`. All requests now go through
[`services/api.js`](../study-planner-frontend/src/services/api.js), which sends
`Authorization: Bearer <token>` to `VITE_API_URL` (default `/api`).

## What the server enforces

- Every task route requires a valid token, and every task query is scoped to the token's `userId`.
- Only allowlisted, validated fields are written. Dates must be real, and the date rules are
  applied on the server whatever the client sends.
- No request body, however malformed, can crash the process or return internal error details.
