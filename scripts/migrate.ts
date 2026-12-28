import "./env";
import { runMigrations } from "../src/server/migrate";
import { getPool } from "../src/server/db";

runMigrations()
  .then(() => console.log("[migrate] database is up-to-date"))
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => getPool().end());
