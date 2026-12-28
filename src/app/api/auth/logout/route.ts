import { clearCookieHeader } from "@/server/auth";
import { json } from "@/server/http";

export async function POST() {
  const res = json({ ok: true });
  res.headers.append("set-cookie", clearCookieHeader());
  return res;
}
