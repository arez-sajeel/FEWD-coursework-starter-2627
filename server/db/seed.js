// Manual reset: `npm run seed`. Replaces the demo user's tasks with fresh demo tasks;
// other users' tasks are left alone. The server also creates the demo data by itself
// on an empty database.
import { resetDemoData, DEMO_USERNAME, DEMO_PASSWORD } from "./demoData.js";

try {
  await resetDemoData();
  console.log(`Seed complete: tasks for "${DEMO_USERNAME}" recreated; other users' tasks untouched.`);
  console.log(`Login with username "${DEMO_USERNAME}" and password "${DEMO_PASSWORD}".`);
} catch (err) {
  console.error("Seed failed:", err);
  process.exitCode = 1;
}
