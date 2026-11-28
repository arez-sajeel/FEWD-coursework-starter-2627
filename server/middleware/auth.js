import jwt from "jsonwebtoken";
import config from "../config.js";
import { unauthorized } from "../errors.js";

// Expects "Authorization: Bearer <token>". Any problem (missing header, wrong scheme,
// bad signature, expired, unexpected payload) is a 401.
export const authenticate = (req, res, next) => {
  const header = req.get("authorization");
  const match = typeof header === "string" ? /^Bearer (\S+)$/.exec(header) : null;
  if (!match) return next(unauthorized());

  let payload;
  try {
    payload = jwt.verify(match[1], config.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    return next(unauthorized("Invalid or expired token"));
  }

  if (typeof payload?.userId !== "string" || payload.userId === "") {
    return next(unauthorized("Invalid or expired token"));
  }

  req.userId = payload.userId;
  next();
};

export const signToken = (userId) =>
  jwt.sign({ userId }, config.jwtSecret, { algorithm: "HS256", expiresIn: config.jwtExpiresIn });
