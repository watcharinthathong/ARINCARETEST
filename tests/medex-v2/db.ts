import 'dotenv/config';
import mysql from 'mysql2/promise';

/** DB staging อ่านอย่างเดียว (schema production_arincare) — credential จาก .env STG_DB_* */
export async function dbQuery<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const c = await mysql.createConnection({
    host: process.env.STG_DB_HOST, port: Number(process.env.STG_DB_PORT ?? 3306),
    user: process.env.STG_DB_USER, password: process.env.STG_DB_PASSWORD, database: process.env.STG_DB_NAME,
  });
  try {
    await c.query('SET SESSION TRANSACTION READ ONLY');
    const [rows] = await c.query(sql, params);
    return rows as T[];
  } finally {
    await c.end();
  }
}
