import express from "express";
import bcrypt from "bcrypt";
import { createUser, findUserForLogin } from "../models/userModel.js";
import { signToken } from "../middleware/auth.js";
import { unauthorized } from "../errors.js";
import { validateRegistration, validateLogin } from "../validation/userValidation.js";

const router = express.Router();
const BCRYPT_ROUNDS = 10;

// Compared against when the username does not exist, so a failed login takes about
// as long whether or not the account exists (no username discovery by timing).
const DUMMY_HASH = await bcrypt.hash("timing-equaliser-not-a-real-password", BCRYPT_ROUNDS);

router.post("/register", async (req, res) => {
  const { username, password } = validateRegistration(req.body);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await createUser({ username, passwordHash });
  res.status(201).json(user);
});

router.post("/login", async (req, res) => {
  const { username, password } = validateLogin(req.body);
  const user = await findUserForLogin(username);
  const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);

  if (!user || !valid) throw unauthorized("Invalid username or password");

  res.json({ token: signToken(user._id) });
});

export default router;
