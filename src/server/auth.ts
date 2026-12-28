import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { q, q1 } from "./db";

export const AUTH_COOKIE = "qz_host";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dagen

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET ontbreekt of is te kort (minimaal 32 tekens).");
  return new TextEncoder().encode(s);
}

export interface HostIdentity {
  id: string;
  email: string;
  name: string;
}

export async function signHost(h: HostIdentity) {
  return new SignJWT({ email: h.email, name: h.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(h.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

export async function verifyHostToken(token: string | undefined | null): Promise<HostIdentity | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return { id: payload.sub, email: String(payload.email ?? ""), name: String(payload.name ?? "") };
  } catch {
    return null;
  }
}

export function parseCookies(header: string | undefined | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function cookieHeader(token: string, secure: boolean) {
  return `${AUTH_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure ? "; Secure" : ""}`;
}
export function clearCookieHeader() {
  return `${AUTH_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export async function hostCount() {
  const r = await q1<{ n: string }>(`SELECT count(*)::text AS n FROM hosts`);
  return Number(r?.n ?? 0);
}

export async function createHost(email: string, name: string, password: string) {
  const id = crypto.randomUUID();
  const hash = await bcrypt.hash(password, 11);
  await q(`INSERT INTO hosts(id, email, name, password_hash) VALUES ($1, lower($2), $3, $4)`, [id, email.trim(), name.trim(), hash]);
  return { id, email: email.trim().toLowerCase(), name: name.trim() };
}

export async function setHostPassword(email: string, password: string) {
  const hash = await bcrypt.hash(password, 11);
  const row = await q1<{ id: string }>(`UPDATE hosts SET password_hash = $2 WHERE email = lower($1) RETURNING id`, [email.trim(), hash]);
  return !!row;
}

export async function checkLogin(email: string, password: string): Promise<HostIdentity | null> {
  const row = await q1(`SELECT * FROM hosts WHERE email = lower($1)`, [email.trim()]);
  if (!row) {
    await bcrypt.compare(password, "$2a$11$abcdefghijklmnopqrstuuJ9V1pG6a0ilnYQZpWQ0zU6gS6GgVW1u"); // gelijke responstijd
    return null;
  }
  const ok = await bcrypt.compare(password, row.password_hash);
  return ok ? { id: row.id, email: row.email, name: row.name } : null;
}

/* eenvoudige rate limiter in geheugen */
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  b.n++;
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  return b.n <= max;
}
