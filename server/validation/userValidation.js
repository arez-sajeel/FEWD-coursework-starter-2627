import { validationError } from "../errors.js";
import { requireJsonObject } from "./body.js";

const USERNAME_MIN = 3;
const USERNAME_MAX = 30;
const PASSWORD_MIN = 8;
// bcrypt ignores everything after 72 bytes, so longer passwords would be silently truncated.
const PASSWORD_MAX_BYTES = 72;

const throwIfErrors = (errors) => {
  if (Object.keys(errors).length > 0) throw validationError(errors);
};

// Requiring strings is what blocks operator injection such as {"username": {"$gt": ""}}.
export const validateRegistration = (body) => {
  requireJsonObject(body);
  const { username, password } = body;
  const errors = {};

  if (typeof username !== "string") {
    errors.username = "username must be a string";
  } else {
    const length = username.trim().length;
    if (length < USERNAME_MIN || length > USERNAME_MAX) {
      errors.username = `username must be ${USERNAME_MIN} to ${USERNAME_MAX} characters`;
    }
  }

  if (typeof password !== "string") {
    errors.password = "password must be a string";
  } else if (password.length < PASSWORD_MIN) {
    errors.password = `password must be at least ${PASSWORD_MIN} characters`;
  } else if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
    errors.password = `password must be at most ${PASSWORD_MAX_BYTES} bytes`;
  }

  throwIfErrors(errors);
  return { username: username.trim(), password };
};

// Login only checks shape, not the registration length rules, so accounts created
// under older rules can still sign in.
export const validateLogin = (body) => {
  requireJsonObject(body);
  const { username, password } = body;
  const errors = {};

  if (typeof username !== "string" || username.trim() === "") {
    errors.username = "username is required";
  }
  if (typeof password !== "string" || password === "") {
    errors.password = "password is required";
  } else if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
    errors.password = `password must be at most ${PASSWORD_MAX_BYTES} bytes`;
  }

  throwIfErrors(errors);
  return { username: username.trim(), password };
};
