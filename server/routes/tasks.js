import express from "express";
import { authenticate } from "../middleware/auth.js";
import { notFound } from "../errors.js";
import { listTasks, getTask, createTask, updateTask, deleteTask } from "../models/taskModel.js";
import { validateTask, validateStatus, validateFilters } from "../validation/taskValidation.js";

const router = express.Router();

// Every task route requires a logged-in user.
router.use(authenticate);

const TASK_NOT_FOUND = "Task not found";

// The client polls this list to stay fresh. "no-cache" makes the browser check with the server
// every time (sending the ETag Express adds), so an unchanged list is answered with an empty
// 304 instead of the whole list. "private" keeps it out of shared caches, and Vary marks the
// response as specific to the token that asked for it.
router.get("/", async (req, res) => {
  const filters = validateFilters(req.query);
  res.set({ "Cache-Control": "private, no-cache", Vary: "Authorization" });
  res.json(await listTasks(req.userId, filters));
});

router.get("/:id", async (req, res) => {
  const task = await getTask(req.userId, req.params.id);
  if (!task) throw notFound(TASK_NOT_FOUND);
  res.json(task);
});

router.post("/", async (req, res) => {
  const fields = validateTask(req.body);
  res.status(201).json(await createTask(req.userId, fields));
});

router.put("/:id", async (req, res) => {
  const existing = await getTask(req.userId, req.params.id);
  if (!existing) throw notFound(TASK_NOT_FOUND);

  const fields = validateTask(req.body, { existing });
  const updated = await updateTask(req.userId, req.params.id, fields);
  if (!updated) throw notFound(TASK_NOT_FOUND);
  res.json(updated);
});

router.patch("/:id/status", async (req, res) => {
  const status = validateStatus(req.body);
  const updated = await updateTask(req.userId, req.params.id, { status });
  if (!updated) throw notFound(TASK_NOT_FOUND);
  res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const removed = await deleteTask(req.userId, req.params.id);
  if (removed === 0) throw notFound(TASK_NOT_FOUND);
  res.status(204).end();
});

export default router;
