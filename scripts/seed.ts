// Voegt (opnieuw) de voorbeeldquiz toe aan ieder quizmasteraccount dat er geen heeft.
import "./env";
import { q } from "../src/server/db";
import { ensureDemo } from "../src/server/demo";
import { getPool } from "../src/server/db";

(async () => {
  const hosts = await q(`SELECT id, email FROM hosts`);
  for (const h of hosts) {
    await ensureDemo(h.id);
    console.log(`Voorbeeldquiz aanwezig voor ${h.email}`);
  }
  if (!hosts.length) console.log("Nog geen quizmasteraccounts. Registreer eerst via /host/login.");
})().finally(() => getPool().end());
