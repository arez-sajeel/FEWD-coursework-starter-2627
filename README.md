# Study Planner

A single-page app for students to plan coursework. Each user has their own tasks, with a
module, deadline, priority and status, and sees them as a list, a calendar, a board and a
dashboard. The frontend is a React 19 + Vite SPA in
[`study-planner-frontend/`](study-planner-frontend/). The backend is a Node + Express REST API in
[`server/`](server/), which stores data with NeDB and authenticates with JWTs. Users can only
read or change their own tasks, and the server enforces this.

## Live demo

- **App:** https://study-planner-hfdb.onrender.com
- **API:** https://study-planner-api-u8op.onrender.com
- **Demo account:** **`testuser`** / **`password123`** (also shown on the login page), or register
  a new account.

The demo runs on Render's free plan (see [Deployment](#deployment)), which has two effects:

- **Cold start.** The API sleeps after 15 minutes without requests. The next request wakes it,
  which takes about a minute. If logging in or loading tasks takes more than 5 seconds, the app
  says that the server may be starting up.
- **Data does not last.** The API's disk is wiped whenever the service restarts, is redeployed
  or goes to sleep. On the next start the API recreates the demo account with fresh sample
  tasks; any other accounts and tasks are gone. A session from before the wipe is ended with the
  "session expired" message, and logging in again works as normal.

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
| Server (`node --test`) | 12 | 150 |
| Frontend (Vitest, jsdom) | 46 | 686 |

All 836 tests pass on Node 24.11. They need no database, browser or network.

- **Server:** HTTP integration tests against the real Express app with in-memory databases. They
  cover auth, ownership, validation, dates, filters, caching, demo data and the login rate limit
  behind a proxy. Two test files run the real `server.js` in a child process (crash and busy-port
  behaviour), and one checks that `config.js` refuses to load in production without
  `JWT_SECRET` or `CORS_ORIGIN`.
- **Frontend:** unit tests of the pure functions in `src/utils/`; component and page tests with
  Testing Library; a contract test that runs the client's and the server's task validation on the
  same cases; axe-core accessibility checks; whole-app tests of cross-tab sync, protected routes
  and session expiry.

See [docs/TESTING.md](docs/TESTING.md) for the breakdown and how to run single files.

## Project structure

```
.
├── package.json              root scripts (dev, test, lint, build, preview, seed, start)
├── render.yaml               Render Blueprint: API web service and static site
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

## Deployment

The live demo runs on [Render](https://render.com) from [`render.yaml`](render.yaml), a
Blueprint that defines both parts as free services:

| Service | Type | Folder (`rootDir`) | Build command | Serves |
|---|---|---|---|---|
| `study-planner-api` | Node web service | `server/` | `npm ci` | `npm start` (`node server.js`) on the port Render sets in `PORT` |
| `study-planner` | Static site | `study-planner-frontend/` | `npm ci --include=dev`, then `npm run build` with `VITE_API_URL` set to the API's URL plus `/api` | `dist/`, with every path that is not a file rewritten to `/index.html` |

- Each service installs and builds only its own folder. The root `package.json` and its
  `postinstall` are not used on Render, and a change outside a service's folder does not
  redeploy that service.
- `--include=dev` is needed because Vite is a devDependency.
- The rewrite to `/index.html` is what makes deep links and refreshes work (for example
  `/tasks?status=underway` or `/calendar`): Render serves the app's HTML for that path, and the
  router shows the page. Files that exist, such as `/assets/*.js`, are served as they are.
- Both services pin `NODE_VERSION` to 24.11.0, the version the tests are run on.
- `JWT_SECRET` is generated by Render (`generateValue: true`) and exists only in Render's
  settings.
- The build command stops with an error if the API's URL is empty, rather than producing a site
  that sends its requests to itself.
- The two URLs that link the services are entered in the dashboard, not in `render.yaml`:
  the site's URL as the API's `CORS_ORIGIN`, and the API's URL as the site's `API_URL`. Both are
  `sync: false` in the Blueprint, so a Blueprint sync never sets or overwrites them. Render adds
  a suffix to a service's URL when its name is already taken (here `-u8op` and `-hfdb`), so the
  URLs are only known once the services exist. Reading them from Render in the Blueprint
  (`fromService` with `RENDER_EXTERNAL_URL`) was tried first. The value arrived empty, and the
  API refused to start because `CORS_ORIGIN` was not set.

To deploy:

1. Push a branch that contains `render.yaml` to GitHub.
2. In the Render dashboard, choose **New > Blueprint**, connect the repository, select the
   branch and apply the Blueprint. Render creates both services. Their first deploys fail until
   step 3 is done: the API refuses to start without `CORS_ORIGIN`, and the site's build stops
   without `API_URL`.
3. Copy each service's `onrender.com` URL from its page, with no trailing slash. Set it under the
   other service's **Environment**: the site's URL as the API's `CORS_ORIGIN`, and the API's URL
   (without `/api`) as the site's `API_URL`. Save, and deploy both services again.

### Checks on the live deployment

These were run with `curl` against the URLs in [Live demo](#live-demo) on 4 December 2026.
The browser checks were done by hand.

| Check | Result |
|---|---|
| `GET /api/tasks` with no token, and with a malformed token | 401 |
| Demo login, then `GET /api/tasks` | 200: 12 tasks, 4 of each status, all with the same `userId` |
| `GET /api/tasks` again with `If-None-Match` set to the list's ETag | 304 |
| CORS preflight and request from the site's origin | `Access-Control-Allow-Origin` is the site's URL |
| CORS preflight and request from `https://evil.example` | No `Access-Control-Allow-Origin`, so a browser on that origin cannot read the response |
| `/`, `/login`, `/tasks?status=underway`, `/calendar`, `/board`, `/dashboard`, `/no-such-page` on the site | 200 with the app's HTML. The app shows its own 404 page for the last one |
| The built `/assets/index-*.js` | 200 as `application/javascript`. A missing `/assets/*.js` gets a 404, not the HTML |
| Built JavaScript | Contains the API's URL once. It contains no `localhost:3000` or `localhost:5173`, no development secret and no `JWT_SECRET`. The demo password appears once, in the login page's hint |
| In a browser: demo login, refreshing on deep links, two-tab sync, `.ics` download | As expected |
| Login rate limit keyed on the client's own address (`TRUST_PROXY=3`) | Yes; see below |

**Login rate limit behind Render's proxies.** Requests reach the API through Cloudflare
(responses carry `Server: cloudflare` and `CF-RAY`) and then Render's own proxies. Each proxy
adds an address to `X-Forwarded-For`. `TRUST_PROXY` tells Express how many proxies to skip from
the right to reach the client's address, which the login rate limit counts against.

How the hop count was found: `req.ip` was identified on the live API at each setting.

- Each rate-limited response's `RateLimit-Policy` header includes a partition key, `pk`. In
  express-rate-limit 8, `pk` is the first 12 hex characters of the SHA-256 of the key it
  counted against, base64-encoded. That key is `req.ip`.
- Hashing an address the same way therefore shows whether `req.ip` was that address.
- The client's public address came from Cloudflare's `/cdn-cgi/trace` on the API's hostname.
- Other addresses were found by hashing every address in Cloudflare's published IPv4 ranges and
  in the private ranges, and comparing.

| `TRUST_PROXY` | What `req.ip` was | Effect on the login limit |
|---|---|---|
| 1 | One of three Render internal addresses (`10.x.x.x`) | Shared by everyone, and spread over three counters (no 429 after 14 attempts) |
| 2 | A Cloudflare edge address, different on almost every request | Practically none: each attempt started a new count |
| 3 | The client's public address | Counted per client |

With `TRUST_PROXY=3` (4 December 2026, 4 failed logins from one machine):
- `pk` matched the client's public address on all 4 attempts.
- The remaining count went 9, 8, 7, 6.
- 2 of the attempts carried a made-up `X-Forwarded-For` address. Cloudflare keeps such an entry
  and adds the real address after it, so with the right count the made-up entry is never used.
  It was not used: `pk` never matched it.

So at this setting a client is counted by its own address and cannot choose another one.
With the count one too high, the made-up entry would have become the key.

Not verified:
- **A second client.** A login from a second network (for example a phone on mobile data) was
  not tried. That two clients get separate limits follows from each being counted by its own
  address, but it was not observed.
- **IPv6.** The test client used IPv4. A client on IPv6 is counted by its /56 network
  (express-rate-limit's default); that path was not tested on the live API.
- **The 429 at this setting.** The 429 on the 11th attempt was not re-run on the live API at
  `TRUST_PROXY=3`. It is covered by the server tests and was checked against a local production
  build.
- **Future changes on Render's side.** The count depends on how many proxies Render puts in front
  of the service, which Render could change. After such a change, the check above shows whether
  `req.ip` is still the client's address. Scripts and raw output are not in the repository.

### Environment variables

Nothing needs setting for local use. In deployment these apply (Render's values are in
[`render.yaml`](render.yaml)):

| Variable | Used by | Default | When to set it |
|---|---|---|---|
| `NODE_ENV` | server | `development` | Set `production` in deployment. The server then refuses to start without `JWT_SECRET` and `CORS_ORIGIN`, so no development default is used in production. (`test` is used by the test suite: in-memory databases, no login rate limit, no demo data) |
| `JWT_SECRET` | server | A fixed development-only secret | **Required** when `NODE_ENV=production`. Use a long random string; changing it logs everyone out |
| `CORS_ORIGIN` | server | `http://localhost:5173` | **Required** when `NODE_ENV=production`: the frontend's origin(s), comma-separated, e.g. `https://planner.example.com`. Browsers on any other origin cannot read the API's responses |
| `TRUST_PROXY` | server | off | The number of reverse proxies in front of the API (`1`, `2`, ...; `true` means 1). Express then takes the client's address from `X-Forwarded-For`, so the login rate limit counts each client separately. Too low, and every client shares the proxy's address and one limit; too high, and a client can choose its own address by sending the header. On Render it is `3` (see [Checks on the live deployment](#checks-on-the-live-deployment)) |
| `PORT` | server | `3000` | When the host assigns a port (Render does). A value that is not a port number (0 to 65535) falls back to 3000. The dev and preview proxies expect 3000 |
| `VITE_API_URL` | frontend build | `/api` | When the API is on another origin: its full URL including `/api`, e.g. `https://planner-api.example.com/api`. Read at build time, so set it before `npm run build` |
| `VITE_SHOW_DEMO_ACCOUNT` | frontend build | off | `true` shows the demo account's details on the login page of a production build (development always shows them). Read at build time |

Sources: [`server/config.js`](server/config.js),
[`study-planner-frontend/src/services/api.js`](study-planner-frontend/src/services/api.js) and
[`study-planner-frontend/src/pages/LoginPage.jsx`](study-planner-frontend/src/pages/LoginPage.jsx).

In development and preview, Vite forwards `/api` to the API, so the browser talks to one origin
and CORS is not involved. The NeDB files live in `server/db/`, so the API must run as a single
process, and the data lasts only as long as that disk does. Render's free plan has no persistent
disk (see [Live demo](#live-demo)).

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
- NeDB keeps the whole database in memory and in local files, so the API must run as one process,
  and data lasts only as long as its disk. On the free Render deployment that is until the next
  restart, redeploy or sleep. The login rate-limit counts are also per process and reset on
  restart.
- On the free Render deployment the first request after 15 minutes without traffic takes about a
  minute, while the API starts.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the client and API split the work, diagrams,
  state management, data flow and a folder-by-folder guide
- [docs/API.md](docs/API.md): every endpoint, with request and response formats and status codes
- [docs/TESTING.md](docs/TESTING.md): test strategy, how to run each suite, and counts
- [docs/SECURITY.md](docs/SECURITY.md): the security problems in the starter API, how each was
  fixed, and the regression tests that cover them
