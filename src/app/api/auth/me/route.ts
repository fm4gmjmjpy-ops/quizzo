import { currentHost, json } from "@/server/http";

export async function GET() {
  const host = await currentHost();
  return json({ host });
}
