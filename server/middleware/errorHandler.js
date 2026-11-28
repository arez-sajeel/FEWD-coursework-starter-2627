import config from "../config.js";
import { HttpError } from "../errors.js";

export const notFoundHandler = (req, res) => {
  res.status(404).json({ error: "Not found" });
};

// Express recognises error middleware by its four parameters, so `next` must stay.
export const errorHandler = (err, req, res, next) => {
  if (err instanceof HttpError) {
    const body = { error: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json(body);
  }

  // Errors raised by express.json() before our code runs.
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body is too large" });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: "Bad request" });
  }

  if (!config.isTest) console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
