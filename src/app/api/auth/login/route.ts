import { z } from "zod";
import { checkLogin, cookieHeader, rateLimit, signHost } from "@/server/auth";
import { handle, HttpError, isSecure, json } from "@/server/http";

export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (!rateLimit("login:" + ip, 10, 60_000)) throw new HttpError(429, "Te veel inlogpogingen. Wacht een minuut.");
  const body = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) }).parse(await req.json());
  const host = await checkLogin(body.email, body.password);
  if (!host) throw new HttpError(401, "E-mailadres of wachtwoord klopt niet.");
  const token = await signHost(host);
  const res = json({ ok: true, host });
  res.headers.append("set-cookie", cookieHeader(token, isSecure(req)));
  return res;
});
