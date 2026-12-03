# Study Planner

A single-page app for students to plan coursework: tasks with modules, deadlines, priorities and
statuses, shown as a list, a calendar and a board.

- `study-planner-frontend/` - React 19 + Vite SPA (React Router 7, CSS Modules, Vitest)
- `server/` - Node + Express REST API with NeDB storage and JWT authentication

## Run it

Requires Node.js 22 or newer.

```bash
npm install     # installs the root, server/ and study-planner-frontend/ dependencies
npm run dev     # starts the API (port 3000) and the app (port 5173) together
```

Open http://localhost:5173 and log in with the demo account **testuser** / **password123**
(created automatically the first time the server starts with an empty database), or register a new account.

No `.env` file or other setup is needed: every setting has a development default.

## Scripts (run from the repository root)

| Script | What it does |
|---|---|
| `npm run dev` | API and frontend together, with reload on change. Ctrl+C stops both. |
| `npm test` | Server tests (Node test runner), then frontend tests (Vitest) |
| `npm run lint` | ESLint on the frontend |
| `npm run build` | Production build of the frontend into `study-planner-frontend/dist/` |
| `npm run preview` | Builds the frontend, then serves the production build at http://localhost:4173 with the API. Ctrl+C stops both. |
| `npm start` | API only, without reload |
| `npm run seed` | Resets the demo user's tasks |

### Auditing the production build

Run `npm run preview` (stop `npm run dev` first: both use port 3000 for the API). The preview
server forwards `/api` to the API, as the dev server does, so no configuration is needed.
For Lighthouse, open http://localhost:4173 in Chrome, log in, go to the page to audit, then
DevTools > Lighthouse > Analyze page load. The login page can also be audited from the
command line: `npx lighthouse http://localhost:4173/login --view`.

## Sync and reminders

- **Other tabs in the same browser:** a change confirmed by the server is posted on a
  `BroadcastChannel` and appears in the other tabs straight away, with no request. Logging out
  in one tab logs out all of them; logging in as another user switches every tab to that user
  with an empty, freshly loaded list.
- **Other devices:** the task list is fetched again every 30 seconds while the tab is visible,
  and immediately when the tab is shown or focused. Requests never overlap, polling stops while
  the tab is hidden, and an unchanged list is answered with an empty `304` (ETag).
- **Reminders:** the bell lists overdue tasks and tasks due today or tomorrow. Optional browser
  notifications (turned on from the bell) cover tasks due today or tomorrow, once per task per day.
- **Calendar export:** Export (all tasks or the current view) and Add to calendar (one task)
  download an `.ics` file of all-day events on the deadline, with a reminder at 09:00 the day before.

Limitations:

- Notifications only appear while the app is open in a tab. Reminders with the app closed would
  need a service worker and server push, which the app does not have.
- Android Chrome and iOS Safari only show notifications through a service worker or an installed
  web app, so there the option shows as unavailable; the reminder list still works.
- A change on another device can take up to 30 seconds to appear, or until the tab is focused.
- The `.ics` file is a one-off copy, not a subscription. Google Calendar ignores the file's
  reminders and uses its own default notifications; Outlook and Apple Calendar keep them.

## Configuration for deployment

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `VITE_API_URL` | frontend build | `/api` | Full URL of the API, e.g. `https://my-api.example.com/api` |
| `JWT_SECRET` | server | development-only secret | **Required** when `NODE_ENV=production` |
| `PORT` | server | `3000` | API port |
| `CORS_ORIGIN` | server | `http://localhost:5173` | Comma-separated origins allowed to call the API |

In development the Vite dev server proxies `/api` to the API on port 3000, so the browser only
talks to one origin and CORS is not involved.
