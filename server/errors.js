// All errors are handled in one place

// An error with an HTTP status number (400 = bad input, 401 = not logged in,
// 403 = not allowed, 404 = not found, 409 = conflict)
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Check user input with a zod "schema" (the description of what is allowed).
// If something is wrong we stop with error 400 and a clear message
export function validate(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const issue = result.error.issues[0]; // Show only the first problem
    throw new HttpError(400, `${issue.path.join('.')}: ${issue.message}`);
  }
  return result.data;
}

// Express calls this function for every error, and we answer with JSON
export function errorHandler(error, req, res, next) {
  // These two codes come from the database: 23505 = duplicate value, 23503 = related record not found
  if (error.code === '23505') return res.status(409).json({ error: 'Already exists' });
  if (error.code === '23503') return res.status(400).json({ error: 'Related record not found' });
  const status = error.status || 500;
  if (status === 500) console.error(error); // Unknown errors are written in the server log only
  // Never show the details of an unknown error to the user
  res.status(status).json({ error: status === 500 ? 'Something went wrong' : error.message });
}
