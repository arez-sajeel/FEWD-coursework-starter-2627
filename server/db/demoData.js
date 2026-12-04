import bcrypt from "bcrypt";
import { createUser, countUsers, findUserForLogin } from "../models/userModel.js";
import { createTask } from "../models/taskModel.js";
import { taskDB } from "./database.js";
import { validateTask } from "../validation/taskValidation.js";
import { addDays, todayString } from "../validation/dates.js";

export const DEMO_USERNAME = "testuser";
export const DEMO_PASSWORD = "password123";

const FEWD = "Front-End Web Development";
const SE = "Software Engineering";
const DB = "Databases";
const PP = "Professional Practice";

// Every date is a number of days from today, so the demo always looks current: two tasks
// overdue, one due today, the rest spread over the next few weeks, and four completed ones
// with logged hours (about 30% over their estimates, for the dashboard's estimate check).
// `createdDaysAgo` is when the task would have been added: a deadline that has now passed
// was still in the future then, which is how an overdue task can exist at all.
const DEMO_TASKS = [
  {
    title: "Build the Study Planner dashboard",
    description: "Summary tiles, focus list and workload chart",
    module: FEWD,
    startDate: -3,
    deadline: 5,
    priority: "high",
    status: "underway",
    tags: ["react", "charts"],
    estimatedHours: 10,
    actualHours: 4,
    createdDaysAgo: 5,
  },
  {
    title: "Accessibility audit of the coursework site",
    description: "Keyboard, screen reader and colour contrast checks",
    module: FEWD,
    deadline: -2,
    priority: "medium",
    status: "underway",
    tags: ["accessibility"],
    estimatedHours: 4,
    actualHours: 1.5,
    notes: "Forms done; dialogs still to check",
    createdDaysAgo: 12,
  },
  {
    title: "Write coursework report",
    description: "Explain architecture and state management",
    module: FEWD,
    startDate: 4,
    deadline: 14,
    priority: "high",
    status: "not-started",
    tags: ["report"],
    estimatedHours: 8,
    actualHours: 0,
    createdDaysAgo: 2,
  },
  {
    title: "Record demo video",
    description: "Five-minute walkthrough of the app",
    module: FEWD,
    deadline: 16,
    priority: "medium",
    status: "not-started",
    tags: ["video"],
    createdDaysAgo: 1,
  },
  {
    title: "Revise REST APIs",
    description: "Endpoints and HTTP methods",
    module: SE,
    deadline: -6,
    priority: "low",
    status: "completed",
    tags: ["api", "revision"],
    estimatedHours: 3,
    actualHours: 3,
    notes: "Completed practice exercises",
    createdDaysAgo: 14,
  },
  {
    title: "Unit testing lab",
    description: "Write tests for the date utilities",
    module: SE,
    startDate: -4,
    deadline: 0,
    priority: "high",
    status: "underway",
    tags: ["testing"],
    estimatedHours: 3,
    actualHours: 2,
    createdDaysAgo: 6,
  },
  {
    title: "Design patterns quiz",
    description: "Online quiz on observer, strategy and factory",
    module: SE,
    deadline: -1,
    priority: "medium",
    status: "not-started",
    tags: ["quiz"],
    estimatedHours: 2,
    actualHours: 0,
    createdDaysAgo: 8,
  },
  {
    title: "Group project sprint review",
    description: "Prepare the demo and the burndown chart",
    module: SE,
    startDate: 1,
    deadline: 9,
    priority: "medium",
    status: "not-started",
    tags: ["group"],
    estimatedHours: 6,
    actualHours: 0,
    createdDaysAgo: 3,
  },
  {
    title: "ER diagram for the library system",
    description: "Entities, relationships and cardinality",
    module: DB,
    deadline: -9,
    priority: "medium",
    status: "completed",
    tags: ["design"],
    estimatedHours: 4,
    actualHours: 6,
    createdDaysAgo: 15,
  },
  {
    title: "SQL joins worksheet",
    description: "Inner, left and self joins",
    module: DB,
    deadline: 3,
    priority: "medium",
    status: "underway",
    tags: ["sql"],
    estimatedHours: 2,
    actualHours: 2.5,
    notes: "Taking longer than expected",
    createdDaysAgo: 4,
  },
  {
    title: "Normalisation practice",
    description: "Take the sample tables to third normal form",
    module: DB,
    deadline: -3,
    priority: "low",
    status: "completed",
    tags: ["revision"],
    estimatedHours: 5,
    actualHours: 6.5,
    createdDaysAgo: 10,
  },
  {
    title: "Reflective log entry",
    description: "Week 9 reflection on teamwork",
    module: PP,
    deadline: -4,
    priority: "low",
    status: "completed",
    tags: ["reflection"],
    estimatedHours: 2,
    actualHours: 2.5,
    createdDaysAgo: 9,
  },
];

export const DEMO_TASK_COUNT = DEMO_TASKS.length;

// The demo tasks with real dates, plus the day each was "created" on.
const demoTasks = (today) =>
  DEMO_TASKS.map(({ startDate, deadline, createdDaysAgo, ...task }) => ({
    createdOn: addDays(today, -createdDaysAgo),
    task: {
      ...task,
      deadline: addDays(today, deadline),
      ...(startDate === undefined ? {} : { startDate: addDays(today, startDate) }),
    },
  }));

const ensureDemoUser = async () => {
  const existing = await findUserForLogin(DEMO_USERNAME);
  if (existing) return existing._id;
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await createUser({ username: DEMO_USERNAME, passwordHash });
  return user.id;
};

// Demo tasks go through the same validation and model code as the API, each checked as
// it would have been on the day it was created.
const insertDemoTasks = async (userId) => {
  for (const { task, createdOn } of demoTasks(todayString())) {
    await createTask(userId, validateTask(task, { today: createdOn }));
  }
};

// Run on server start: if there are no users at all (for example a fresh clone, where
// the .db files are not in git), create the demo account so a fresh clone has an account to log in with.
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
