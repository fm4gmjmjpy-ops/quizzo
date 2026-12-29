import { z } from "zod";
import { cookieHeader, createHost, hostCount, rateLimit, signHost } from "@/server/auth";
import { handle, HttpError, isSecure, json } from "@/server/http";
import { createPsmrQuiz } from "@/server/psmr";

export const GET = handle(async () => {
  const n = await hostCount();
  return json({ open: n === 0 || !!process.env.HOST_SIGNUP_CODE, needsCode: n > 0 && !!process.env.HOST_SIGNUP_CODE });
});

export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (!rateLimit("register:" + ip, 5, 60_000)) throw new HttpError(429, "Te veel pogingen. Wacht een minuut.");
  const body = z
    .object({
      name: z.string().trim().min(1).max(80),
      email: z.string().trim().email().max(200),
      password: z.string().min(8, "Kies een wachtwoord van minimaal 8 tekens.").max(200),
      code: z.string().max(200).optional(),
    })
    .parse(await req.json());
  const n = await hostCount();
  if (n > 0) {
    const code = process.env.HOST_SIGNUP_CODE;
    if (!code) throw new HttpError(403, "Registreren is gesloten. Er bestaat al een quizmasteraccount.");
    if (body.code !== code) throw new HttpError(403, "De registratiecode klopt niet.");
  }
  try {
    const host = await createHost(body.email, body.name, body.password);
    await createPsmrQuiz(host.id).catch((e) => console.error("[psmr]", e));
    const token = await signHost(host);
    const res = json({ ok: true, host });
    res.headers.append("set-cookie", cookieHeader(token, isSecure(req)));
    return res;
  } catch (e: any) {
    if (String(e.message).includes("hosts_email_key")) throw new HttpError(409, "Er bestaat al een account met dit e-mailadres.");
    throw e;
  }
});
