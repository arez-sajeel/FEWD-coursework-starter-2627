# CLAUDE.md — Study Planner (FEWD coursework)

Instructions for AI coding agents working in this repo. Written by the student to steer the agent;
this file is part of the documented AI-collaboration process.

## Project
Student Study Planner SPA. React 19 + Vite frontend (`study-planner-frontend/`) and Node/Express +
NeDB REST API (`server/`), JWT auth. Assessed coursework at GenAI level 3 ("AI collaboration"):
the student must understand, evaluate and be able to explain every line.

## Hard requirements (from the brief)
- Register/login. Users can only ever read or change **their own** data (enforce on the server, not just the UI).
- Tasks: title, module, description, deadline, priority; status `not-started | underway | completed`.
- List view **and** calendar view. Keyword search. Filters: module, deadline, status. Edit, delete.
- Reject invalid/illogical dates on **both** client and server.
- Single-page app. Markers must be able to run it with **only `npm install`** (no .env, no manual config).
  Any env var needs a safe development default.

## Conventions
- Imports from `react-router` only (v7). Do not mix in `react-router-dom` APIs.
- Folders: `pages/` (routed screens), `components/` (reusable UI), `hooks/`, `context/`, `services/` (all HTTP calls go through `services/api.js`), `utils/` (pure functions).
- Business logic (filtering, sorting, date validation, stats) lives in pure functions in `utils/` with Vitest tests, not inside components.
- Styling: CSS Modules + global design tokens (CSS custom properties) in `index.css`. Mobile-first and responsive. Light and dark themes.
- Accessibility: semantic HTML, labelled inputs, keyboard-operable controls, visible focus.
- Every new dependency must be justified (what it does, why not hand-written, size). Prefer a few well-known libraries.
- Server: every async route handles errors; validate and whitelist request bodies; return proper status codes (400 bad input, 401 unauthenticated, 404 not found or not owned).

## How to work
- Keep changes small and feature-scoped. Explain non-obvious code in the summary, not with noisy comments.
- No emoji or debug `console.log`s in code.
- Run lint and tests before calling something done. Verify UI changes in the browser.
- Never commit or push unless the student asks. One feature per commit.
- Do not write the coursework report, the video script or any reflective text. Factual change logs are fine.
