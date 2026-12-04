// Single source of configuration. Every value has a safe development default so the
// project runs after `npm install` with no .env file.

const env = process.env;

const nodeEnv = env.NODE_ENV ?? "development";
const isProduction = nodeEnv === "production";
const isTest = nodeEnv === "test";

const DEV_JWT_SECRET = "dev-only-insecure-secret-change-me";

// Production never falls back to a development default for these two.
if (isProduction && !env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set when NODE_ENV=production");
}
if (isProduction && !env.CORS_ORIGIN?.trim()) {
  throw new Error("CORS_ORIGIN must be set when NODE_ENV=production");
}

const parsePort = (value, fallback) => {
  const port = Number(value);
  return Number.isInteger(port) && port >= 0 && port <= 65535 ? port : fallback;
};

// The number of reverse proxies in front of the API, for Express's "trust proxy": req.ip is
// then the address that many hops back in X-Forwarded-For. Too low and every client shares
// the proxy's address (one login limit for everyone); too high and a client can pick its own
// address by sending the header. "true" means 1. Anything else, including unset, is off.
export const parseTrustProxy = (value) => {
  if (value === "true") return 1;
  const hops = Number(value);
  return /^\d+$/.test(value ?? "") && hops >= 1 ? hops : false;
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
  trustProxy: parseTrustProxy(env.TRUST_PROXY),
  loginRateLimit: {
    enabled: !isTest,
    windowMs: 15 * 60 * 1000,
    limit: 10,
  },
};

export default config;
