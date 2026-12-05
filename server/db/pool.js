// Database connection
import pg from 'pg';
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing (see .env.example)');

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// Helper: run a query and return the rows
// Values are sent separately ($1, $2) to prevent SQL injection
export async function query(sql, params = []) {
  const result = await pool.query(sql, params);
  return result.rows;
}

// Transaction: either all steps succeed or none of them
export async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(async (sql, params) => (await client.query(sql, params)).rows);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
