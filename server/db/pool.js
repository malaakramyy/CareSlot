// Database connection (PostgreSQL)
import pg from 'pg';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing (see .env.example)');

// A pool keeps a few connections open and reuses them
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// Helper: run a query and return the rows
// Values are sent separately ($1, $2) to prevent SQL injection
export async function query(sql, params = []) {
  const result = await pool.query(sql, params);
  return result.rows;
}

// Transaction: either all steps succeed or none of them
// Usage: transaction(async (run) => { await run('SQL 1'); await run('SQL 2'); })
export async function transaction(work) {
  const client = await pool.connect(); // Take one connection for the whole transaction
  try {
    await client.query('BEGIN');
    const result = await work(async (sql, params) => (await client.query(sql, params)).rows);
    await client.query('COMMIT'); // All steps worked: save everything
    return result;
  } catch (error) {
    await client.query('ROLLBACK'); // A step failed: undo everything
    throw error;
  } finally {
    client.release(); // Give the connection back to the pool
  }
}
