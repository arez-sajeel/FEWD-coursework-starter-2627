import path from "node:path";
import Datastore from "nedb-promises";
import config from "../config.js";

// Paths are resolved from this file, not the working directory, so the server can be
// started from any folder. Tests use in-memory stores and never touch the real files.
export const dataFilePath = (file) => path.join(import.meta.dirname, file);

const store = (file) =>
  config.isTest
    ? Datastore.create({ inMemoryOnly: true })
    : Datastore.create({ filename: dataFilePath(file), autoload: true });

export const taskDB = store("tasks.db");
export const userDB = store("users.db");

await userDB.ensureIndex({ fieldName: "username", unique: true });
await taskDB.ensureIndex({ fieldName: "userId" });
