// Single source of configuration. Every value has a safe development default so the
// project runs after `npm install` with no .env file.

const env = process.env;

const nodeEnv = env.NODE_ENV ?? "development";
const isProduction = nodeEnv === "production";
const isTest = nodeEnv === "test";

const DEV_JWT_SECRET = "dev-only-insecure-secret-change-me";

if (isProduction && !env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set when NODE_ENV=production");
}

const parsePort = (value, fallback) => {
  const port = Number(value);
  return Number.isInteger(port) && port >= 0 && port <= 65535 ? port : fallback;
};

const config = {
  nodeEnv,
  isProduction,
  isTest,
  port: parsePort(env.PORT, 3000),
  jwtSecret: env.JWT_SECRET || DEV_JWT_SECRET,
  jwtExpiresIn: "1h",
  corsOrigins: (env.CORS_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  trustProxy: env.TRUST_PROXY === "true",
  loginRateLimit: {
    enabled: !isTest,
    windowMs: 15 * 60 * 1000,
    limit: 10,
  },
};

export default config;
