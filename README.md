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
| `npm start` | API only, without reload |
| `npm run seed` | Resets the demo user's tasks |

## Configuration for deployment

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `VITE_API_URL` | frontend build | `/api` | Full URL of the API, e.g. `https://my-api.example.com/api` |
| `JWT_SECRET` | server | development-only secret | **Required** when `NODE_ENV=production` |
| `PORT` | server | `3000` | API port |
| `CORS_ORIGIN` | server | `http://localhost:5173` | Comma-separated origins allowed to call the API |

In development the Vite dev server proxies `/api` to the API on port 3000, so the browser only
talks to one origin and CORS is not involved.
