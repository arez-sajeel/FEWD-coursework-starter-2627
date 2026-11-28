import { randomUUID } from "node:crypto";
import { taskDB } from "../db/database.js";

// Every query includes userId, so a task that belongs to someone else behaves exactly
// like one that does not exist. Input is validated by the caller before it gets here.

export const listTasks = (userId, filters = {}) =>
  taskDB.find({ ...filters, userId }).sort({ deadline: 1 });

export const getTask = (userId, id) => taskDB.findOne({ _id: id, userId });

export const createTask = (userId, fields) => {
  const now = new Date();
  return taskDB.insert({ ...fields, _id: randomUUID(), userId, createdAt: now, updatedAt: now });
};

// Resolves to the updated task, or undefined if no task matched.
export const updateTask = (userId, id, fields) =>
  taskDB.update(
    { _id: id, userId },
    { $set: { ...fields, updatedAt: new Date() } },
    { returnUpdatedDocs: true }
  );

// Resolves to the number of tasks removed (0 or 1).
export const deleteTask = (userId, id) => taskDB.remove({ _id: id, userId });
