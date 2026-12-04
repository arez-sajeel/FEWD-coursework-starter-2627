# Study Planner

A single-page app for students to plan coursework. Each user has their own tasks, with a
module, deadline, priority and status, and sees them as a list, a calendar, a board and a
dashboard. The frontend is a React 19 + Vite SPA in
[`study-planner-frontend/`](study-planner-frontend/). The backend is a Node + Express REST API in
[`server/`](server/), which stores data with NeDB and authenticates with JWTs. Users can only
read or change their own tasks, and the server enforces this.

## Features

- **Accounts:** register, log in and log out. Sessions last 1 hour, and logging out in one tab
  logs out every tab.
- **Tasks:** create, edit and delete tasks with these fields: title, module, description, deadline,
  optional start date, priority, status (`not-started`, `underway`, `completed`), estimated and
  actual hours, tags and notes.
- **Validation:** dates that do not exist, past deadlines and a start date after the deadline are
  rejected by both the client and the server.
- **List view:** keyword search, filters (module, status, priority, deadline range, hide
  completed) and sorting. All of these are kept in the URL, so they survive a reload and Back.
- **Calendar view:** a month grid, or a day agenda on small screens. Move a task to another day by
  dragging or with the keyboard (move mode).
- **Board view:** Not started, Underway and Completed columns, moved between by drag or keyboard,
  with a soft limit on Underway tasks. Completing a task can prompt for the hours it took.
- **Dashboard:** summary figures, a "work on next" list, a 14-day workload forecast against a daily
  capacity, progress by module and estimate accuracy.
- **Reminders:** a bell lists overdue tasks and tasks due today or tomorrow. Optional browser
  notifications cover tasks due today or tomorrow.
- **Calendar export:** download all tasks, the current view or one task as an `.ics` file.
- **Sync:** changes appear in other tabs straight away, and changes from other devices are picked
  up within 30 seconds.
- **Interface:** light, dark and system themes; works from phone to desktop widths; keyboard and
  screen-reader accessible.

## Requirements

- Node.js **22.13 or newer** (the `engines` field in each `package.json`), with the npm that
  comes with it.

## Quick start

```bash
npm install
npm run dev
```

1. `npm install` installs the root dependencies, and its `postinstall` script then installs
   `server/` and `study-planner-frontend/`.
2. `npm run dev` starts the API on port 3000 and the frontend on port 5173 together. Ctrl+C stops
   both.
3. Open **http://localhost:5173** and log in with the demo account **`testuser`** /
   **`password123`**, or register a new account.

You need no `.env` file and no other setup: every setting has a development default. The first
time the API starts with an empty database, it creates the demo account and a set of sample tasks,
with deadlines relative to today, and prints:

```
Empty database: created demo user "testuser" (password "password123") with sample tasks.
```

The database files (`server/db/users.db`, `server/db/tasks.db`) are created at that point. They
are not in git.

## Scripts

Run these from the repository root.

| Script | What it does | When to use it |
|---|---|---|
| `npm run dev` | Starts the API (`node --watch`, port 3000) and the Vite dev server (port 5173) together, both reloading on change. The dev server forwards `/api` to the API | Day-to-day use and development |
| `npm test` | Server tests (Node test runner), then frontend tests (Vitest) | Before committing, or to check a fresh clone |
| `npm run lint` | ESLint on the frontend | Before committing |
| `npm run build` | Production build of the frontend into `study-planner-frontend/dist/` | Before deploying the frontend |
| `npm run preview` | Builds the frontend, then serves the build at http://localhost:4173 together with the API. `/api` is forwarded just as in `dev` | To try or audit the production build. Stop `npm run dev` first, because both use port 3000 |
| `npm run seed` | Replaces the demo user's tasks with fresh demo tasks, creating the demo user if needed. Other users' tasks are not touched | To reset the demo data (see [Troubleshooting](#troubleshooting)) |
| `npm start` | The API only, without reload | To run the API on its own, e.g. in deployment |

`npm run test:watch --prefix study-planner-frontend` runs Vitest in watch mode.

**Auditing with Lighthouse:**

1. Run `npm run preview`.
2. Open http://localhost:4173 in Chrome and log in.
3. Go to the page you want to audit, then open DevTools > Lighthouse > Analyze page load.

The login page can also be audited from the command line:
`npx lighthouse http://localhost:4173/login --view`.

## Tests

```bash
npm test
```

| Suite | Files | Tests |
|---|---|---|
| Server (`node --test`) | 11 | 132 |
| Frontend (Vitest, jsdom) | 45 | 678 |

All 810 tests pass on Node 24.11 and on Node 22.13. They need no database, browser or network.

- **Server:** HTTP integration tests against the real Express app with in-memory databases. They
  cover auth, ownership, validation, dates, filters, caching and demo data, and two tests run the
  real `server.js` in a child process (crash and busy-port behaviour).
- **Frontend:** unit tests of the pure functions in `src/utils/`; component and page tests with
  Testing Library; a contract test that runs the client's and the server's task validation on the
  same cases; axe-core accessibility checks; whole-app tests of cross-tab sync, protected routes
  and session expiry.

See [docs/TESTING.md](docs/TESTING.md) for the breakdown and how to run single files.

## Project structure

```
.
├── package.json              root scripts (dev, test, lint, build, preview, seed, start)
├── docs/                     architecture, API, testing and security documentation
├── server/                   Express API
│   ├── server.js             start-up (demo data, listen, busy-port message)
│   ├── app.js                Express app: middleware, routes, error handling
│   ├── config.js             all settings and their defaults
│   ├── routes/               users (register, login) and tasks (CRUD, status)
│   ├── middleware/           JWT authentication, error handler
│   ├── validation/           request body and query validation
│   ├── models/               NeDB queries (every task query scoped to the user)
│   ├── db/                   database setup, demo data, seed script, *.db files (not in git)
│   └── test/                 Node test runner tests
└── study-planner-frontend/   React + Vite SPA
    ├── index.html
    ├── vite.config.js        dev/preview proxy for /api, Vitest settings
    ├── scripts/vitest.js     starts Vitest (works around a Windows path issue)
    └── src/
        ├── main.jsx, App.jsx entry point, providers, routes
        ├── pages/            one component per route
        ├── layouts/          app shell and login/register layout
        ├── components/       reusable UI (CSS Modules)
        ├── context/          auth, tasks (reducer) and toast providers
        ├── hooks/            shared behaviour (URL criteria, polling, editor, preferences...)
        ├── services/         api.js (all HTTP), session, BroadcastChannel, notifications
        ├── utils/            pure functions with tests (validation, filters, dates, stats...)
        ├── test/             test setup, helpers and whole-app tests
        └── index.css         design tokens, light and dark themes
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has a folder-by-folder guide.

## Configuration for deployment

Nothing needs setting for local use. To deploy, set these variables:

| Variable | Used by | Default | When to set it |
|---|---|---|---|
| `NODE_ENV` | server | `development` | Set `production` in deployment. The server then refuses to start without `JWT_SECRET`. (`test` is used by the test suite: in-memory databases, no login rate limit, no demo data) |
| `JWT_SECRET` | server | A fixed development-only secret | **Required** when `NODE_ENV=production`. Use a long random string; changing it logs everyone out |
| `PORT` | server | `3000` | When the host assigns a port. A value that is not a port number (0 to 65535) falls back to 3000. The dev and preview proxies expect 3000 |
| `CORS_ORIGIN` | server | `http://localhost:5173` | When the frontend is served from another origin than the API: the frontend's origin(s), comma-separated, e.g. `https://planner.example.com` |
| `TRUST_PROXY` | server | off | Set `true` when the API runs behind one reverse proxy (most hosting platforms), so the login rate limit sees each client's IP rather than the proxy's |
| `VITE_API_URL` | frontend build | `/api` | When the API is on another origin: its full URL including `/api`, e.g. `https://planner-api.example.com/api`. Read at build time, so set it before `npm run build` |

Sources: [`server/config.js`](server/config.js) and
[`study-planner-frontend/src/services/api.js`](study-planner-frontend/src/services/api.js).

In development and preview, Vite forwards `/api` to the API, so the browser talks to one origin
and CORS is not involved. The NeDB files live in `server/db/`, so the API needs a writable,
persistent disk and must run as a single process.

## Troubleshooting

### Port already in use

If port 3000 is taken, usually by another copy of the API, the API does not start and prints:

```
Port 3000 is already in use, so the API cannot start.
Another copy of this server (or another program) is probably running.
To free the port, stop that program. To find it: "netstat -ano | findstr :3000" on Windows,
or "lsof -i :3000" on macOS/Linux.
Or start the API on another port by setting the PORT environment variable
(the frontend's dev proxy expects 3000, so only do this when running the API on its own).
```

Under `npm run dev` the API runs with `node --watch`, which then prints
`Failed running 'server.js'. Waiting for file changes before restarting...` and keeps waiting.
The frontend keeps running, but its `/api` requests go to whatever program holds port 3000. Press
Ctrl+C, stop the other program and run `npm run dev` again. With `npm start` or `npm run preview`
the API exits with code 1 instead, and `npm run preview` then stops the preview server too.

If only port 5173 is taken, Vite starts on the next free port (5174, ...) and prints the URL to
open. The `/api` proxy still works.

### "Too many login attempts, please try again later"

Login is limited to 10 attempts per IP address per 15 minutes, counting successful logins too.
Through the dev server every attempt comes from the same local address, so all users of one
machine share the limit. The counts are held in memory: stop and restart `npm run dev` to reset
them.

### Resetting the demo data

- **Demo tasks only:** stop the API (Ctrl+C), run `npm run seed`, then `npm run dev` again. This
  replaces `testuser`'s tasks with fresh ones, with dates relative to today, and leaves other
  accounts alone. Stop the API first: a running API keeps its own copy of the data in memory and
  will not show the reset until it restarts.
- **Everything:** stop the API, delete `server/db/users.db` and `server/db/tasks.db`, then
  `npm run dev`. The API finds an empty database and creates the demo account again. Every other
  account and task is deleted.

### Node version too old

With Node older than 22.13, `npm install` prints `npm warn EBADENGINE Unsupported engine` for this
project and for some dependencies (concurrently, vitest). Things then break in places. For
example, on Node 20 `npm test` stops at once with
`Could not find '...\server\test\*.test.js'`, because Node 20's test runner does not expand that
pattern.

To fix it, check the version with `node --version`, then install Node 22.13 or newer (the current
LTS from https://nodejs.org, or `nvm install --lts`). Delete the `node_modules` folders (root,
`server/`, `study-planner-frontend/`) and run `npm install` again.

## Known limitations

- Browser notifications only appear while the app is open in a tab. There is no service worker or
  server push, so nothing is shown while the app is closed.
- Android Chrome and iOS Safari only show notifications from a service worker or an installed web
  app, so on those browsers the notification option shows as unavailable. The reminder list still
  works.
- A change made on another device appears within 30 seconds, or as soon as the tab is shown or
  focused. Polling pauses while the tab is hidden or the browser is offline.
- There is no offline mode: changes made while offline fail and are rolled back, not queued.
- The `.ics` export is a one-off copy, not a subscription: later changes are not reflected in the
  calendar app. Google Calendar ignores the file's reminders (an alarm at 09:00 the day before) and
  uses its own defaults; Outlook and Apple Calendar keep them.
- Preferences (theme, WIP limit, daily capacity, notifications on/off) are stored per browser in
  `localStorage`, not on the server, so they do not follow the user to another device.
- There is no token refresh: after 1 hour the user is logged out and must log in again.
- NeDB keeps the whole database in memory and in local files, so the API must run as one process
  with a persistent disk. The login rate-limit counts are also per process and reset on restart.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the client and API split the work, diagrams,
  state management, data flow and a folder-by-folder guide
- [docs/API.md](docs/API.md): every endpoint, with request and response formats and status codes
- [docs/TESTING.md](docs/TESTING.md): test strategy, how to run each suite, and counts
- [docs/SECURITY.md](docs/SECURITY.md): the security problems in the starter API, how each was
  fixed, and the regression tests that cover them
