# Architecture

The Study Planner has two parts:

- **[`study-planner-frontend/`](../study-planner-frontend/)**: a React 19 single-page app built
  with Vite, using React Router 7 and CSS Modules.
- **[`server/`](../server/)**: a Node/Express 5 REST API that stores data with NeDB, an embedded
  file database, and authenticates with JWTs.

They talk only over HTTP JSON. The API is documented in [API.md](API.md).

## System overview

```mermaid
flowchart LR
  subgraph browser["Browser"]
    tabs["React app, one per tab"]
    ls[("localStorage<br/>session and preferences")]
    bc(["BroadcastChannel<br/>studyPlanner.tasks"])
    tabs <--> ls
    tabs <--> bc
  end

  subgraph vite["Vite dev server :5173 or preview :4173"]
    static["Static files<br/>index.html, JS, CSS"]
    proxy["Proxy for /api"]
  end

  subgraph api["Express API :3000"]
    mw["cors, express.json 100 kB,<br/>login rate limit"]
    routes["routes/users.js<br/>routes/tasks.js"]
    auth["middleware/auth.js<br/>JWT check"]
    val["validation/"]
    models["models/"]
    err["middleware/errorHandler.js"]
    mw --> routes
    routes --> auth
    routes --> val
    routes --> models
    routes -.->|errors| err
  end

  subgraph disk["server/db/"]
    users[("users.db")]
    tasks[("tasks.db")]
  end

  tabs -- "page load" --> static
  tabs -- "fetch /api/..." --> proxy
  proxy --> mw
  models --> users
  models --> tasks
```

- In development (`npm run dev`) and in preview (`npm run preview`), the browser loads the app
  and calls `/api` on the same Vite origin, and Vite forwards `/api` to `http://localhost:3000`
  ([`vite.config.js`](../study-planner-frontend/vite.config.js)). The browser therefore never
  makes a cross-origin request.
- A deployed frontend can call an API on another origin by building with `VITE_API_URL`. The API
  then allows that origin through `CORS_ORIGIN`; see the
  [README](../README.md#configuration-for-deployment).
- NeDB keeps each collection in memory and appends changes to its file. In test mode it is
  memory-only ([`db/database.js`](../server/db/database.js)).

## Where each concern lives

| Concern | Where | Notes |
|---|---|---|
| Authentication | Server | Passwords are hashed with bcrypt and tokens signed in [`routes/users.js`](../server/routes/users.js). Every task route checks `Authorization: Bearer` in [`middleware/auth.js`](../server/middleware/auth.js). The client stores the token and reads its `exp` claim only to log out on time; it never verifies it |
| Ownership | Server | Every task query includes the caller's `userId` ([`models/taskModel.js`](../server/models/taskModel.js)), so another user's task behaves as if it does not exist (404). The client cannot widen this |
| Validation | Both | The server is authoritative: [`validation/taskValidation.js`](../server/validation/taskValidation.js) allowlists fields and checks every value and date rule. The client checks the same rules in [`utils/taskValidation.js`](../study-planner-frontend/src/utils/taskValidation.js) to show field errors before sending, and also shows the server's `details` if it rejects a request. A [contract test](TESTING.md#clientserver-validation-contract-40-tests) runs both on the same cases. One difference: the client silently drops empty tag entries, while the server rejects an empty tag |
| Persistence | Server | NeDB files `server/db/users.db` and `tasks.db`. No task data is stored in the browser |
| Search, filters, sort | Client | The client fetches the full task list once ([`TasksProvider`](../study-planner-frontend/src/context/TasksProvider.jsx)) and filters, searches and sorts it with pure functions in [`utils/taskFilters.js`](../study-planner-frontend/src/utils/taskFilters.js) and [`utils/taskSearch.js`](../study-planner-frontend/src/utils/taskSearch.js). The criteria are kept in the URL. The API also accepts `module`, `status` and `priority` filters, but the client does not use them |
| Dashboard figures, workload, calendar layout, board columns | Client | Pure functions in [`src/utils/`](../study-planner-frontend/src/utils/), calculated from the task list |
| Reminders and notifications | Client | Calculated from the task list. Notifications use the browser's `Notification` API while a tab is open; there is no service worker or server push |
| Calendar export (.ics) | Client | Generated in the browser by [`utils/ics.js`](../study-planner-frontend/src/utils/ics.js) and downloaded as a file |
| Preferences | Client | Theme, WIP limit, daily capacity, notifications on/off and the filter panel's state are stored in `localStorage` and are not synced to the server |
| Freshness | Both | The server sends cache headers and an ETag for the task list. The client polls and broadcasts changes between tabs; see [Data flow](#data-flow-for-a-change) |

## Frontend structure

```mermaid
flowchart TB
  main["main.jsx<br/>StrictMode, BrowserRouter"] --> toast["ToastProvider"]
  toast --> authp["AuthProvider"]
  authp --> app["App.jsx<br/>route table"]

  app --> authlayout["AuthLayout"]
  authlayout --> guest["RedirectIfAuthed"]
  guest --> login["LoginPage /login"]
  guest --> register["RegisterPage /register"]
  authlayout --> notfound["NotFoundPage *"]

  app --> require["RequireAuth"]
  require --> tasksp["TasksProvider key=token"]
  tasksp --> applayout["AppLayout<br/>nav, ReminderCentre, AccountMenu,<br/>CompletionHoursPrompt"]
  applayout --> dash["DashboardPage /dashboard"]
  applayout --> list["TasksPage /tasks"]
  applayout --> cal["CalendarPage /calendar"]
  applayout --> board["BoardPage /board"]

  subgraph shared["Shared by Tasks, Calendar and Board"]
    tvl["TaskViewLayout<br/>toolbar, filters, chips"]
    crit["useTaskViewCriteria<br/>URL search and filters"]
    editor["useTaskEditor and TaskForm"]
    move["useMoveMode and useTaskDrag<br/>Calendar and Board only"]
  end
  list --> shared
  cal --> shared
  board --> shared
  dash --> editor

  tasksp --> api["services/api.js<br/>only HTTP client"]
  authp --> api
```

- **Provider order** ([`main.jsx`](../study-planner-frontend/src/main.jsx)): the router is
  outermost, so every component can use routing hooks. `ToastProvider` wraps `AuthProvider`, so a
  toast shown at logout stays visible.
- **Route table** ([`App.jsx`](../study-planner-frontend/src/App.jsx)): `/` redirects to
  `/dashboard`. Every page is imported statically; there are no lazy routes.
- **Guards** ([`components/RouteGuards.jsx`](../study-planner-frontend/src/components/RouteGuards.jsx)):
  - `RequireAuth` sends a logged-out visitor to `/login` and remembers the page they wanted.
  - `RedirectIfAuthed` sends a logged-in user from `/login` or `/register` to that page, or to
    `/dashboard`.
- **`TasksProvider` placement:** it sits inside `RequireAuth` and is keyed on the token. Task data
  exists only while someone is logged in. A logout, or a switch to another user in another tab,
  mounts a fresh, empty provider.

## State management

There is no external state library. Each kind of state lives in one place:

| State | Lives in | Persistence and sync |
|---|---|---|
| **Session** (token, username) | [`AuthProvider`](../study-planner-frontend/src/context/AuthProvider.jsx), read with `useAuth()` | `localStorage["studyPlanner.session"]` ([`services/session.js`](../study-planner-frontend/src/services/session.js)), checked on load: a malformed or expired value is removed. A timer logs out when the JWT's `exp` passes ([`utils/token.js`](../study-planner-frontend/src/utils/token.js)). A 401 on any authenticated request also logs out, through `setUnauthorizedHandler` in [`services/api.js`](../study-planner-frontend/src/services/api.js). Other tabs follow through the `storage` event: logout logs every tab out, and a login as another user switches every tab |
| **Tasks** (list, load status, error, pending writes) | [`TasksProvider`](../study-planner-frontend/src/context/TasksProvider.jsx) with [`tasksReducer`](../study-planner-frontend/src/context/tasksReducer.js), read with `useTasks()` | Loaded from the API. Kept fresh by polling and by `BroadcastChannel` messages from other tabs. Not stored in the browser |
| **Search, filters, sort** | The URL query string ([`hooks/useTaskCriteria.js`](../study-planner-frontend/src/hooks/useTaskCriteria.js), parsed by [`utils/taskQuery.js`](../study-planner-frontend/src/utils/taskQuery.js)) | Parameters: `q`, `module`, `status`, `priority` (the last three can repeat), `due` (`overdue`, `today`, `week`, `month`, `custom`), `from` and `to` (with `due=custom`), `sort` (`priority`, `newest`, `title`; default deadline) and `completed=hide`. They survive reload, Back and sharing a link, and the nav links carry them between Tasks, Calendar and Board |
| **View position** | The URL | `?month=YYYY-MM` on the calendar ([`useCalendarMonth`](../study-planner-frontend/src/hooks/useCalendarMonth.js)). `?task=<id>` opens that task's edit dialog on `/tasks` and is then removed ([`useOpenTaskFromUrl`](../study-planner-frontend/src/hooks/useOpenTaskFromUrl.js)) |
| **Preferences** | `localStorage` through [`useUserPreference`](../study-planner-frontend/src/hooks/useUserPreference.js) and [`useTheme`](../study-planner-frontend/src/hooks/useTheme.js) | Per username: `studyPlanner.wipLimit.<user>` (default 3), `studyPlanner.dailyCapacity.<user>` (default 4), `studyPlanner.deadlineNotifications.<user>`, `studyPlanner.filterPanel.<view>.<user>`, and the notification log `studyPlanner.notified.<user>`. Per browser: `studyPlanner.theme` (`light` or `dark`; absent means follow the system), applied by an inline script in [`index.html`](../study-planner-frontend/index.html) before first paint. Open tabs pick up changes through the `storage` event |
| **Form state** | [`useForm`](../study-planner-frontend/src/hooks/useForm.js), local to [`TaskForm`](../study-planner-frontend/src/components/TaskForm.jsx) and the login and register pages | Not persisted. Holds the controlled string values, client and server field errors, the submitting flag and whether the form is dirty. Closing a dirty task form asks before discarding. [`useTaskEditor`](../study-planner-frontend/src/hooks/useTaskEditor.js) holds which task, if any, the dialog is editing |
| **Toasts** | [`ToastProvider`](../study-planner-frontend/src/context/ToastProvider.jsx), shown with `useToast()` | At most 4 at a time. Successes close after 5 s; errors stay until dismissed |
| **Small UI state** (open menus, drag, move mode) | `useState` in the component or hook that owns it | None |

## Data flow for a change

Changing a task's status on the board, as an example:

```mermaid
sequenceDiagram
  participant Page as BoardPage
  participant Prov as TasksProvider
  participant API as Express API
  participant Other as Other tab

  Page->>Prov: changeStatus(id, "completed")
  Prov->>Prov: record pending write, dispatch replaced with the new status
  Note over Page,Prov: The card moves at once
  Prov->>API: PATCH /api/tasks/:id/status
  alt 200 OK
    API-->>Prov: saved task
    Prov->>Prov: dispatch replaced with saved task plus other pending writes
    Prov-)Other: BroadcastChannel upsert with saved task
    Other->>Other: applyRemoteChange
  else 404
    API-->>Prov: Task not found
    Prov->>Prov: dispatch removed, error toast
  else other error
    API-->>Prov: 4xx or 5xx or network error
    Prov->>Prov: dispatch replaced with previous task, error toast, request a sync
  end
```

Source: `applyOptimistic` and the actions in
[`TasksProvider.jsx`](../study-planner-frontend/src/context/TasksProvider.jsx), with the pure
merge functions in [`utils/taskSync.js`](../study-planner-frontend/src/utils/taskSync.js).

1. **Optimistic update.** These actions change the list before the request is sent:
   - `update` (edit form), `changeStatus` (status menu, board move), `reschedule` (calendar move),
     `logTime` and `recordHours` record a pending write, then dispatch `tasks/replaced` with the
     changed task.
   - `remove` records a pending delete, then dispatches `tasks/removed`.
   - `create` is **not** optimistic: the task is added only once the server returns it with its
     id.
2. **Success.** The pending entry is cleared. The server's version replaces the optimistic one,
   with any other writes still pending for that task laid on top.
3. **Rollback.** On failure:
   - The previous version is put back: `tasks/replaced`, or `tasks/restored` at its old position
     for a delete.
   - An error toast is shown, except for a 401, which logs out, and for edit-form validation
     errors, which the form shows.
   - A refresh is requested.

   A 404 is treated as "deleted elsewhere": the task is removed and the user is told. For a delete,
   a 404 counts as success.
4. **Cross-tab broadcast.** Only a change the server has confirmed is posted, on the
   `BroadcastChannel` `studyPlanner.tasks`
   ([`services/tabChannel.js`](../study-planner-frontend/src/services/tabChannel.js)).
   - Messages are `{ v: 1, user, type: "upsert", task }` or `{ v: 1, user, type: "remove", id }`.
   - A receiving tab ignores messages for another user or another version. Otherwise it applies the
     change without a request (`applyRemoteChange`), unless the change is older than its own copy
     or the task has a delete pending in that tab.
   - Without `BroadcastChannel`, the other tabs catch up at their next poll.
5. **Polling refresh** ([`hooks/useVisiblePolling.js`](../study-planner-frontend/src/hooks/useVisiblePolling.js)):
   - The list is fetched again every 30 s while the tab is visible and online. It is also fetched
     straight away when the tab is shown, focused or comes back online, unless a refresh finished
     less than 2 s earlier.
   - Requests never overlap. After a failure the interval doubles, up to 5 minutes.
   - If any write started or finished, or a broadcast arrived, while a poll was in flight, its
     response is discarded and the poll retried after 1 s. This stops a stale list from
     overwriting a newer optimistic change.
   - A usable list is merged with the pending writes (`mergeServerTasks`) and dispatched as
     `tasks/synced`. Unchanged tasks keep their object identity, so they do not re-render.
6. **HTTP caching.** `GET /api/tasks` is sent with `Cache-Control: private, no-cache` and an ETag,
   so the browser's own HTTP cache revalidates each poll and the server answers an unchanged list
   with an empty 304. The client has no ETag code of its own.

Session changes travel separately, through the `storage` event, as described under
[State management](#state-management).

## Folder guide

### `study-planner-frontend/src/`

| Path | Contents |
|---|---|
| [`main.jsx`](../study-planner-frontend/src/main.jsx) | Entry point: providers and the router |
| [`App.jsx`](../study-planner-frontend/src/App.jsx) | Route table and guards |
| [`index.css`](../study-planner-frontend/src/index.css) | Global design tokens (CSS custom properties) for the light and dark themes, base element styles, focus styles |
| [`context/`](../study-planner-frontend/src/context/) | `AuthProvider`, `TasksProvider` (plus `tasksReducer.js`) and `ToastProvider`, each with its context object in a separate `.js` file |
| [`hooks/`](../study-planner-frontend/src/hooks/) | Context readers (`useAuth`, `useTasks`, `useToast`) and behaviour shared between pages: URL criteria, the task editor, move mode, drag, polling, preferences, today's date, keyboard shortcuts (`/` focuses search, `M` starts move mode), focus management and notifications |
| [`services/`](../study-planner-frontend/src/services/) | Code that talks to the outside world: `api.js` (every HTTP request), `session.js` (stored session), `tabChannel.js` (BroadcastChannel), `notifications.js` (Notification API), `download.js` (file download) |
| [`utils/`](../study-planner-frontend/src/utils/) | Pure functions with no React, each with a test file: validation, dates, filtering, search, URL parsing, sorting, dashboard figures, workload, calendar and board layout, reminders, `.ics` generation, sync merging, token decoding |
| [`components/`](../study-planner-frontend/src/components/) | Reusable UI, each with a CSS Module: form controls, dialogs, task cards and list, toolbar, filters and chips, calendar grid and agenda, board columns and cards, dashboard cards, reminder centre, menus, toasts, route guards |
| [`pages/`](../study-planner-frontend/src/pages/) | One component per route: Dashboard, Tasks, Calendar, Board, Login, Register, NotFound |
| [`layouts/`](../study-planner-frontend/src/layouts/) | `AppLayout` (skip link, header, main navigation, account menu, completion prompt; a bottom tab bar on small screens and a sidebar from 900 px) and `AuthLayout` (centred card for login and register) |
| [`test/`](../study-planner-frontend/src/test/) | Test setup and helpers (`setup.js`, `renderApp.jsx`, fetch stubs, fake BroadcastChannel, axe helper) and the whole-app tests; see [TESTING.md](TESTING.md) |

### `server/`

| Path | Contents |
|---|---|
| [`server.js`](../server/server.js) | Start-up: creates the demo data if there are no users, starts listening, and explains a busy port instead of crashing |
| [`app.js`](../server/app.js) | `createApp()`: Express settings, middleware order, routes, 404 and error handlers. Separate from `server.js` so tests can start it on any port |
| [`config.js`](../server/config.js) | Every setting, read once from environment variables, each with a development default |
| [`errors.js`](../server/errors.js) | `HttpError` and helpers (`badRequest`, `unauthorized`, `notFound`, `conflict`, `validationError`) |
| [`middleware/`](../server/middleware/) | `auth.js` (Bearer token check, `signToken`) and `errorHandler.js` (turns any error into a JSON response) |
| [`routes/`](../server/routes/) | `users.js` (register, login) and `tasks.js` (task CRUD and status) |
| [`validation/`](../server/validation/) | Body and query validation: task fields and filters, registration and login, real-date checks, the JSON-object check |
| [`models/`](../server/models/) | The only code that queries NeDB. Every task query includes `userId`, and user records leave the model without the password hash |
| [`db/`](../server/db/) | `database.js` (opens the stores and indexes), `demoData.js` (the demo account and tasks, with dates relative to today) and `seed.js` (`npm run seed`). The `.db` files are created here at run time and are not in git |
| [`test/`](../server/test/) | Node test runner files; see [TESTING.md](TESTING.md#server-tests) |
