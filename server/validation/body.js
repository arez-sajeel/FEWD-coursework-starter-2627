import { badRequest } from "../errors.js";

// Express 5 leaves req.body undefined when there is no body or it is not JSON.
// Rejecting anything that is not a plain object also covers null, arrays and primitives.
export const requireJsonObject = (body) => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw badRequest("Request body must be a JSON object");
  }
  return body;
};
