import bcrypt from "bcrypt";
import { createUser, countUsers, findUserForLogin } from "../models/userModel.js";
import { createTask } from "../models/taskModel.js";
import { taskDB } from "./database.js";
import { validateTask } from "../validation/taskValidation.js";
import { addDays, todayString } from "../validation/dates.js";

export const DEMO_USERNAME = "testuser";
export const DEMO_PASSWORD = "password123";

// Deadlines are relative to today so the demo data never starts out overdue.
const demoTasks = (today) => [
  {
    title: "Study React hooks",
    description: "Focus on useState and useEffect",
    module: "Front-End Web Development",
    startDate: today,
    deadline: addDays(today, 7),
    priority: "high",
    status: "underway",
    tags: ["react", "hooks"],
    estimatedHours: 5,
    actualHours: 2,
    notes: "Need more practice with useEffect",
  },
  {
    title: "Write coursework report",
    description: "Explain architecture and state management",
    module: "Web Development",
    deadline: addDays(today, 14),
    priority: "medium",
    status: "not-started",
    tags: ["report", "architecture"],
    estimatedHours: 8,
    actualHours: 0,
  },
  {
    title: "Revise REST APIs",
    description: "Endpoints and HTTP methods",
    module: "Software Engineering",
    deadline: addDays(today, 3),
    priority: "low",
    status: "completed",
    tags: ["api", "revision"],
    estimatedHours: 3,
    actualHours: 3,
    notes: "Completed practice exercises",
  },
];

const ensureDemoUser = async () => {
  const existing = await findUserForLogin(DEMO_USERNAME);
  if (existing) return existing._id;
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await createUser({ username: DEMO_USERNAME, passwordHash });
  return user.id;
};

// Demo tasks go through the same validation and model code as the API.
const insertDemoTasks = async (userId) => {
  const today = todayString();
  for (const task of demoTasks(today)) {
    await createTask(userId, validateTask(task, { today }));
  }
};

// Run on server start: if there are no users at all (for example a fresh clone, where
// the .db files are not in git), create the demo account so markers can log in.
// Returns true if it created anything.
export const ensureDemoData = async () => {
  if ((await countUsers()) > 0) return false;
  const userId = await ensureDemoUser();
  await insertDemoTasks(userId);
  return true;
};

// Manual reset used by `npm run seed`: replaces the demo user's tasks with fresh demo
// tasks. Other users' tasks are never touched.
export const resetDemoData = async () => {
  const userId = await ensureDemoUser();
  await taskDB.remove({ userId }, { multi: true });
  await insertDemoTasks(userId);
};
