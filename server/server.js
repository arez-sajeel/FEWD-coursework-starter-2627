import config from "./config.js";
import { createApp } from "./app.js";
import { ensureDemoData, DEMO_USERNAME, DEMO_PASSWORD } from "./db/demoData.js";

if (!config.isTest && (await ensureDemoData())) {
  console.log(
    `Empty database: created demo user "${DEMO_USERNAME}" (password "${DEMO_PASSWORD}") with sample tasks.`
  );
}

// A readable explanation for the person starting the server, without a stack trace.
const startupErrorMessage = (error, port) => {
  if (error.code === "EADDRINUSE") {
    return [
      `Port ${port} is already in use, so the API cannot start.`,
      "Another copy of this server (or another program) is probably running.",
      `To free the port, stop that program. To find it: "netstat -ano | findstr :${port}" on Windows,`,
      `or "lsof -i :${port}" on macOS/Linux.`,
      "Or start the API on another port by setting the PORT environment variable",
      "(the frontend's dev proxy expects 3000, so only do this when running the API on its own).",
    ].join("\n");
  }
  return `Could not start the API on port ${port}: ${error.message}`;
};

// Express 5 passes listen() errors (the server's "error" event) to this callback. Without
// this check a busy port crashed with "Cannot read properties of null (reading 'port')",
// because nothing was listening. exitCode (not process.exit) lets the message finish
// writing before Node exits; nothing else is keeping the process alive at this point.
const server = createApp().listen(config.port, (error) => {
  if (error) {
    console.error(startupErrorMessage(error, config.port));
    process.exitCode = 1;
    return;
  }
  console.log(`Server running on http://localhost:${server.address().port}`);
});
