import pg from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __quizzoPool: pg.Pool | undefined;
}

// numeric -> number
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

export function getPool(): pg.Pool {
  if (!globalThis.__quizzoPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL ontbreekt. Zie .env.example.");
    globalThis.__quizzoPool = new pg.Pool({
      connectionString: url,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      // niet eindeloos wachten als de database onbereikbaar of gepauzeerd is
      connectionTimeoutMillis: 10_000,
    });
    globalThis.__quizzoPool.on("error", (err) => console.error("[db] pool error", err.message));
  }
  return globalThis.__quizzoPool;
}

export async function q<T extends pg.QueryResultRow = any>(text: string, params: unknown[] = []): Promise<T[]> {
  const res = await getPool().query<T>(text, params as any[]);
  return res.rows;
}

export async function q1<T extends pg.QueryResultRow = any>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
