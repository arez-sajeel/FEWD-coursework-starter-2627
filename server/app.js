import express from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";

import config from "./config.js";
import taskRoutes from "./routes/tasks.js";
import userRoutes from "./routes/users.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

// Builds the Express app without starting it, so tests can run it on any port.
// `loginRateLimit` and `trustProxy` override the config, which lets a test switch the limiter
// on and put it behind a pretend proxy.
export const createApp = ({ loginRateLimit = config.loginRateLimit, trustProxy = config.trustProxy } = {}) => {
  const app = express();

  app.disable("x-powered-by");
  if (trustProxy) app.set("trust proxy", trustProxy);
  // Pinned so query values are only ever strings or arrays of strings, never objects.
  app.set("query parser", "simple");

  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: "100kb" }));

  if (loginRateLimit.enabled) {
    app.use(
      "/api/users/login",
      rateLimit({
        windowMs: loginRateLimit.windowMs,
        limit: loginRateLimit.limit,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: { error: "Too many login attempts, please try again later" },
      })
    );
  }

  app.use("/api/tasks", taskRoutes);
  app.use("/api/users", userRoutes);

  app.get("/", (req, res) => {
    res.send("Study Planner API running");
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
