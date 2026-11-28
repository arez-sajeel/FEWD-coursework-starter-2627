// Reads the payload of a JWT without verifying it. Verification is the server's job; the
// client only needs the `exp` claim to know when to end the session.
// A JWT is three base64url parts: header.payload.signature.
export const decodeTokenPayload = (token) => {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[1] === "") return null;

  try {
    // base64url uses - and _ instead of + and /, and drops the = padding that atob needs.
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    const isObject = payload !== null && typeof payload === "object" && !Array.isArray(payload);
    return isObject ? payload : null;
  } catch {
    return null;
  }
};

// The expiry time in milliseconds since the epoch, or null if the token has no usable `exp`.
// JWT `exp` is in seconds.
export const getTokenExpiry = (token) => {
  const exp = decodeTokenPayload(token)?.exp;
  return typeof exp === "number" && Number.isFinite(exp) ? exp * 1000 : null;
};

// A token without a readable `exp` counts as expired: the app could not tell when it ends,
// and the server issues every token with one.
export const isTokenExpired = (token, now = Date.now()) => {
  const expiry = getTokenExpiry(token);
  return expiry === null || expiry <= now;
};

// Milliseconds until the token expires (0 if it already has).
export const msUntilExpiry = (token, now = Date.now()) => {
  const expiry = getTokenExpiry(token);
  return expiry === null ? 0 : Math.max(0, expiry - now);
};
