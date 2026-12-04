import { randomUUID } from "node:crypto";
import { userDB } from "../db/database.js";
import { conflict } from "../errors.js";

const toPublicUser = (user) => ({ id: user._id, username: user.username });

// `passwordHash` must already be hashed. The unique index on username rejects
// duplicates atomically, which avoids the race in a find-then-insert check.
export const createUser = async ({ username, passwordHash }) => {
  try {
    const user = await userDB.insert({ _id: randomUUID(), username, password: passwordHash });
    return toPublicUser(user);
  } catch (err) {
    if (err.errorType === "uniqueViolated") throw conflict("Username is already taken");
    throw err;
  }
};

// Returns the stored record including the hash. Only the login route should use it.
export const findUserForLogin = (username) => userDB.findOne({ username });

export const countUsers = () => userDB.count({});

// Only checks that the account exists; the hash is not returned.
export const userExists = async (id) => (await userDB.count({ _id: id })) > 0;
