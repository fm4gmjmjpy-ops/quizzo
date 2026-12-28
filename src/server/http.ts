import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE, verifyHostToken, type HostIdentity } from "./auth";

export async function currentHost(): Promise<HostIdentity | null> {
  const store = await cookies();
  return verifyHostToken(store.get(AUTH_COOKIE)?.value);
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireHost() {
  const h = await currentHost();
  if (!h) throw new HttpError(401, "Log in als quizmaster.");
  return h;
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });
}

export function handle<T extends any[]>(fn: (...args: T) => Promise<Response>) {
  return async (...args: T) => {
    try {
      return await fn(...args);
    } catch (e: any) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      if (e?.name === "ZodError") return json({ error: "Ongeldige invoer.", issues: e.issues?.slice(0, 5) }, 400);
      console.error("[api]", e);
      return json({ error: "Er ging iets mis op de server." }, 500);
    }
  };
}

export function isSecure(req: Request) {
  const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  return proto === "https";
}
