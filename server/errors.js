// All errors are handled in one place
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Validate user input with zod
export function validate(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, `${issue.path.join('.')}: ${issue.message}`);
  }
  return result.data;
}

export function errorHandler(error, req, res, next) {
  // 23505 = duplicate value, 23503 = related record not found
  if (error.code === '23505') return res.status(409).json({ error: 'Already exists' });
  if (error.code === '23503') return res.status(400).json({ error: 'Related record not found' });
  const status = error.status || 500;
  if (status === 500) console.error(error);
  res.status(status).json({ error: status === 500 ? 'Something went wrong' : error.message });
}
