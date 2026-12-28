import fs from "node:fs";
import path from "node:path";
import { getPool } from "./db";

export async function runMigrations(dir = path.join(process.cwd(), "migrations")) {
  const pool = getPool();
  await pool.query(`CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  await pool.query(`ALTER TABLE _migrations ENABLE ROW LEVEL SECURITY`);
  const done = new Set((await pool.query(`SELECT name FROM _migrations`)).rows.map((r) => r.name));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(`INSERT INTO _migrations(name) VALUES ($1)`, [f]);
      await client.query("COMMIT");
      console.log(`[migrate] toegepast: ${f}`);
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
}
