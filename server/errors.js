// An error carrying an HTTP status. The central error handler sends its message to the
// client; any other error becomes a generic 500.
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (message, details) => new HttpError(400, message, details);
export const unauthorized = (message = "Authentication required") => new HttpError(401, message);
export const notFound = (message = "Not found") => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);

// Builds a 400 from a { field: message } map. The summary joins the messages so a
// client that only shows `error` still tells the user what is wrong.
export const validationError = (errors) =>
  badRequest(Object.values(errors).join(". "), errors);
