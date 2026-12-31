import "./scripts/env";
import http from "node:http";
import next from "next";
import { Server } from "socket.io";
import { runMigrations } from "./src/server/migrate";
import { attachSocketHandlers } from "./src/server/socket";
import { setIO, liveEngines } from "./src/server/registry";
import { cleanupExpiredMedia } from "./src/server/media";
import { getPool } from "./src/server/db";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? "0.0.0.0";

async function main() {
  await runMigrations();
  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const server = http.createServer((req, res) => {
    if (req.url === "/healthz") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("ok");
      return;
    }
    if (req.url === "/healthz/db") {
      // controle voor de organisator: is de database bereikbaar?
      const t0 = Date.now();
      getPool()
        .query("SELECT 1")
        .then(() => {
          res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
          res.end(`database ok (${Date.now() - t0} ms)`);
        })
        .catch((e: Error) => {
          res.writeHead(503, { "content-type": "text/plain; charset=utf-8" });
          res.end(`database NIET bereikbaar: ${e.message}`);
        });
      return;
    }
    void handle(req, res);
  });

  const io = new Server(server, {
    path: "/rt",
    serveClient: false,
    maxHttpBufferSize: 1.5e6,
    pingInterval: 10_000,
    pingTimeout: 8_000,
    cors: { origin: false },
  });
  setIO(io);
  attachSocketHandlers(io);

  // opruimen van verlopen teamfoto's
  setInterval(() => {
    cleanupExpiredMedia()
      .then((n) => n && console.log(`[media] ${n} verlopen teamfoto's verwijderd`))
      .catch(() => {});
  }, 15 * 60_000).unref();

  const shutdown = async () => {
    console.log("[server] afsluiten: spelstatus opslaan…");
    for (const e of await liveEngines()) await e?.saveNow();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  server.listen(port, hostname, () => console.log(`[server] QUIZZO draait op http://localhost:${port} (${dev ? "ontwikkeling" : "productie"})`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
