# Testing

There are two test suites: the API's, run with Node's built-in test runner, and the frontend's,
run with Vitest. `npm test` at the repository root runs the server suite and then the frontend
suite.

Counts from a full run on Node 24.11 (Windows 11):

| Suite | Runner | Files | Tests | Result |
|---|---|---|---|---|
| Server | `node --test` | 12 | 150 (25 suites) | all pass |
| Frontend | Vitest 5 | 46 | 686 | all pass |
| **Total** | | **58** | **836** | |

Before the deployment changes (`render.yaml` and the changes made for it), the 810 tests at that
time also passed on Node 22.13.0, the oldest version allowed by `engines`. The current suite has
not been run on 22.13.

The server suite takes about 11 seconds. The frontend suite took about 4 minutes on the machine
used (Vitest's reported duration); most of that is jsdom start-up and the page tests.

## Running the tests

| Command (from the repository root) | Runs |
|---|---|
| `npm test` | Both suites, server first. Stops if the server suite fails |
| `npm test --prefix server` | Server suite only |
| `npm test --prefix study-planner-frontend` | Frontend suite only |
| `cd server && node --test test/auth.test.js` | One server file |
| `npm test --prefix study-planner-frontend -- src/utils/ics.test.js` | Frontend files whose path contains the given text |
| `npm run test:watch --prefix study-planner-frontend` | Vitest in watch mode |
| `npm run lint` | ESLint on the frontend (not a test, but run alongside them) |

No database, browser or network is needed: the server tests use in-memory databases and the
frontend tests stub `fetch`.

The frontend's `npm test` runs [`scripts/vitest.js`](../study-planner-frontend/scripts/vitest.js)
rather than `vitest` directly. On Windows, Git Bash and VS Code terminals can start Node with a
lower-case drive letter (`c:\...`). Vitest then loads two copies of itself, and every file fails
with "Vitest failed to find the current suite". The script upper-cases the drive letter and then
starts Vitest. On macOS and Linux it changes nothing.

## Frontend tests

Configuration is the `test` block in [`vite.config.js`](../study-planner-frontend/vite.config.js):

- jsdom environment
- `TZ=Europe/London`, so the tests around the clock changes (late March, late October) are real
- 15 s timeout per test
- [`src/test/setup.js`](../study-planner-frontend/src/test/setup.js) as the setup file
- mocks and stubbed globals restored after each test

Test files sit next to the code they test, as `*.test.js` or `*.test.jsx`.

| Kind | Files | Tests |
|---|---|---|
| Unit tests of pure functions and the reducer | 25 | 441 |
| Client/server validation contract | 1 | 40 |
| Component and page tests | 17 | 177 |
| Whole-app integration tests in `src/test/` | 3 | 28 |
| **Total** | **46** | **686** |

### Unit tests of pure functions (441 tests)

Business logic lives in plain functions in [`src/utils/`](../study-planner-frontend/src/utils/),
and each file has a test file beside it. The tests call the function directly, with no rendering.
They cover:

- validation: `taskValidation`, `authValidation`
- dates: `dates`, `calendar`, `hours`
- filtering and search: `taskFilters`, `taskQuery`, `taskSearch`
- dashboard figures: `focusScore`, `workload`, `moduleProgress`, `estimateAccuracy`, `dashboardSummary`
- the board: `board`, `completionHours`
- reminders and export: `reminders`, `ics`
- sync and session: `taskSync`, `token`, `preferences`, `taskDisplay`

This group also includes:

- [`context/tasksReducer.test.js`](../study-planner-frontend/src/context/tasksReducer.test.js): it freezes the state, so any mutation throws.
- [`services/api.test.js`](../study-planner-frontend/src/services/api.test.js) and [`services/session.test.js`](../study-planner-frontend/src/services/session.test.js).
- [`hooks/useToday.test.js`](../study-planner-frontend/src/hooks/useToday.test.js), with fake timers.

Per-file counts:

| File | Tests | File | Tests |
|---|---|---|---|
| `utils/taskFilters` | 43 | `utils/taskSync` | 17 |
| `utils/calendar` | 41 | `utils/focusScore` | 16 |
| `utils/taskValidation` | 36 | `utils/reminders` | 14 |
| `utils/token` | 32 | `utils/completionHours` | 9 |
| `utils/ics` | 30 | `utils/taskDisplay` | 9 |
| `utils/taskQuery` | 24 | `services/session` | 9 |
| `utils/dates` | 23 | `utils/hours` | 8 |
| `context/tasksReducer` | 23 | `utils/estimateAccuracy` | 7 |
| `utils/taskSearch` | 21 | `utils/dashboardSummary` | 6 |
| `utils/workload` | 20 | `services/api` | 6 |
| `utils/authValidation` | 19 | `utils/moduleProgress` | 5 |
| `utils/board` | 18 | `hooks/useToday` | 3 |
| | | `utils/preferences` | 2 |

### Client/server validation contract (40 tests)

[`src/utils/taskValidation.contract.test.js`](../study-planner-frontend/src/utils/taskValidation.contract.test.js)
imports the server's own validators by relative path:
[`server/validation/taskValidation.js`](../server/validation/taskValidation.js) and
[`server/validation/dates.js`](../server/validation/dates.js). These imports exist only in this test,
not in the frontend build.

- **32 form cases.** Each case is run twice, with "today" fixed:
  - Through the client's `validateTaskForm`, using the form's string values.
  - Through the server's `validateTask`, using the payload the form would send (`toTaskPayload`).

  The test asserts that both reject the same set of fields; the messages may differ. The cases
  cover:
  - title length
  - missing and impossible deadlines, and a past deadline on create
  - the start-date rules
  - hours limits
  - tag count and length
  - text lengths
  - edits to an overdue task
- **8 date cases.** The client's and server's `isRealDate` must agree on leap days, 31 April,
  single-digit months and empty strings.

### Component and page tests (177 tests)

These render real components, or the whole app at a route, with Testing Library and drive them
with `user-event` as a user would.

- [`src/test/renderApp.jsx`](../study-planner-frontend/src/test/renderApp.jsx) renders `<App />`
  with the real providers in a `MemoryRouter`, optionally with a stored session. It returns
  helpers for the current location and going back.
- `fetch` is replaced with a stub; there is no MSW and no `vi.mock`:
  - `stubFetch` in [`src/test/helpers.js`](../study-planner-frontend/src/test/helpers.js) sends
    each request to a handler. A request the handler does not expect gets a 599 response
    "Unexpected request", so the test fails visibly.
  - `serveTasks` in [`src/test/tasks.js`](../study-planner-frontend/src/test/tasks.js) is a small
    in-memory task API built on `stubFetch`.
- `BroadcastChannel` is replaced with an in-memory
  [`FakeBroadcastChannel`](../study-planner-frontend/src/test/fakeBroadcastChannel.js). It
  delivers messages to the other channels with the same name, never back to the sender.
- `setup.js` adds stand-ins for `<dialog>`'s `showModal`/`close` and for `matchMedia`, which jsdom
  lacks. After each test it clears `localStorage` and restores real timers.
- Fake timers are used where time matters: midnight roll-over, polling, toasts, dates near
  today and the slow-request notice.
- `vi.stubEnv` sets build-time values such as `VITE_SHOW_DEMO_ACCOUNT`.

| File | Tests | File | Tests |
|---|---|---|---|
| `pages/BoardPage` | 23 | `components/NotificationToggle` | 9 |
| `pages/DashboardPage` | 20 | `components/ReminderCentre` | 9 |
| `pages/CalendarPage` | 19 | `pages/CalendarPage.reschedule` | 8 |
| `pages/TasksPage.filters` | 14 | `components/ExportMenu` | 7 |
| `pages/TasksPage` | 13 | `components/Dialog` | 4 |
| `context/TasksProvider` | 13 | `components/SlowRequestNotice` | 4 |
| `pages/LoginPage` | 11 | `components/AccountMenu` | 3 |
| `context/TasksProvider.sync` | 10 | `pages/RegisterPage` | 1 |
| `components/CompletionHoursPrompt` | 9 | | |

`TasksProvider.test.jsx` and `TasksProvider.sync.test.jsx` cover the optimistic update and rollback
paths and the polling merge. They render the provider with a small `Probe` component that shows
its state and calls its actions.

### Accessibility tests with axe-core

[`src/test/axe.js`](../study-planner-frontend/src/test/axe.js) exports `expectNoAxeViolations()`. It
runs axe-core, the rule engine behind Lighthouse's accessibility audit, on whatever a test has
rendered, and fails with a readable list of the violations.

- `color-contrast` is turned off, because jsdom has no layout or colours. Contrast was checked in a
  real browser with Lighthouse.
- One known exception is filtered out per element, not turned off:
  `label-content-name-mismatch` on calendar day cells (`[role="gridcell"]`). The task buttons
  inside a day cell have their own names.

There are 20 axe checks in 11 test files. They are included in the counts above.

| File | Checks | States checked |
|---|---|---|
| `pages/TasksPage` | 4 | List, task form, delete confirmation, empty states |
| `pages/BoardPage` | 3 | Board, WIP-limit setting open, move mode |
| `pages/CalendarPage` | 2 | Month grid with tasks, empty month |
| `pages/DashboardPage` | 2 | With tasks, with no tasks |
| `pages/LoginPage`, `pages/RegisterPage` | 2 each | With and without field errors |
| `components/AccountMenu`, `ExportMenu`, `ReminderCentre`, `CompletionHoursPrompt` | 1 each | Open |
| `test/protectedRoutes` | 1 | 404 page |

### Whole-app integration tests (28 tests)

Files in [`src/test/`](../study-planner-frontend/src/test/) that exercise several providers
together:

- **[`crossTab.test.jsx`](../study-planner-frontend/src/test/crossTab.test.jsx) (18 tests).**
  - Other tabs hear about a change only after the server confirms it, and never about a change
    the server rejected.
  - Changes received from another tab are applied without a request, and messages about another
    user's tasks are ignored.
  - An open edit form keeps its draft and saves only the edited fields.
  - Logging out in one tab logs out every tab. Logging in as another user switches every tab
    without ever showing the previous user's tasks.
- **[`protectedRoutes.test.jsx`](../study-planner-frontend/src/test/protectedRoutes.test.jsx) (7 tests).**
  - A logged-out visitor is sent to login and then back to the page they wanted.
  - A logged-in user is sent from login to the dashboard.
  - Unknown URLs show the 404 page.
  - Covers the case where registration works but the automatic login fails.
- **[`sessionExpiry.test.jsx`](../study-planner-frontend/src/test/sessionExpiry.test.jsx) (3 tests).**
  The user is logged out, with a message on the login page, when:
  - a request gets a 401;
  - the stored token has already expired when the app loads;
  - the token's expiry time passes, even with no request.

## Server tests

[`server/test/`](../server/test/). Every file first imports
[`setup-env.js`](../server/test/setup-env.js), which sets `NODE_ENV=test`. In test mode
[`config.js`](../server/config.js) and [`db/database.js`](../server/db/database.js) use in-memory
NeDB stores, turn off the login rate limit and skip the demo data, so the tests never touch the
real `.db` files.

Most files are **HTTP integration tests**:

- `startServer()` in [`helpers.js`](../server/test/helpers.js) builds the real app with
  `createApp()` and listens on a free port (port 0).
- The tests send real HTTP requests with `fetch` and check status codes, bodies and headers.
- Helpers register and log in users and create tasks through the API.

Three files start **child processes**:

- [`config.test.js`](../server/test/config.test.js) loads only `config.js` in a new Node process
  with `NODE_ENV=production`, so the production start-up checks run without opening a database.
- [`crash.test.js`](../server/test/crash.test.js) starts the real `server.js` as a separate Node
  process. After each malformed request it checks that the process is still running and that the
  response contains no stack trace.
- [`port-in-use.test.js`](../server/test/port-in-use.test.js) starts `server.js` on a port that is
  already in use. It checks that the server prints an explanation, with no stack trace, and exits
  with code 1.

| File | Tests | Covers |
|---|---|---|
| [`auth.test.js`](../server/test/auth.test.js) | 38 | Registration rules, response without the hash, 409 for duplicates; login, operator injection, the same 401 for an unknown user and a wrong password; Bearer parsing and 9 kinds of bad token; 401 for a token whose user no longer exists; the login rate limit, directly and behind one trusted proxy (separate limits per client, a spoofed `X-Forwarded-For` entry ignored) |
| [`config.test.js`](../server/test/config.test.js) | 15 | `TRUST_PROXY` parsing; with `NODE_ENV=production`, `config.js` loads with `JWT_SECRET` and `CORS_ORIGIN` set and refuses to load without either |
| [`dates.test.js`](../server/test/dates.test.js) | 29 | `isRealDate`; deadline and start-date rules on create and update; editing an overdue task |
| [`validation.test.js`](../server/test/validation.test.js) | 27 | Mass assignment, defaults, trimming, every field's limits, a `PUT` with no known fields, all errors reported at once |
| [`filters.test.js`](../server/test/filters.test.js) | 10 | Query filters scoped to the caller, bracket syntax, invalid and repeated parameters, database path independent of the working directory |
| [`crash.test.js`](../server/test/crash.test.js) | 9 | Malformed requests do not crash the process or leak internals |
| [`ownership.test.js`](../server/test/ownership.test.js) | 7 | Owner set from the token; 404 for other users' tasks; a token required on every task route |
| [`caching.test.js`](../server/test/caching.test.js) | 4 | `Cache-Control`/`Vary`/ETag headers, 304 for an unchanged list, no 304 across users |
| [`missing-body.test.js`](../server/test/missing-body.test.js) | 4 | No body, an empty JSON body or a `text/plain` body gets a 400 on every route that reads the body |
| [`demo-data.test.js`](../server/test/demo-data.test.js) | 3 | Demo user and tasks created on an empty database, once only |
| [`demo-data-existing.test.js`](../server/test/demo-data-existing.test.js) | 3 | No demo data when users exist; `npm run seed` replaces only the demo user's tasks |
| [`port-in-use.test.js`](../server/test/port-in-use.test.js) | 1 | A clear message and exit code 1 when the port is taken |

[SECURITY.md](SECURITY.md) maps each fixed starter bug to the tests above.

## Not covered by automated tests

- Colour contrast, layout and real pointer drag-and-drop. jsdom has no layout, so these need a real
  browser; `npm run preview` serves the production build for Lighthouse (see the README).
- Real `BroadcastChannel`, `Notification` and `<dialog>` focus trapping. The tests use stand-ins.
- Two devices against one server. The polling and ETag logic is tested on each side separately.
