import { z } from "zod";
import { createSession, listSessions } from "@/server/quizzes";
import { handle, HttpError, json, requireHost } from "@/server/http";

export const GET = handle(async () => {
  const host = await requireHost();
  return json({ sessions: await listSessions(host.id) });
});

export const POST = handle(async (req: Request) => {
  const host = await requireHost();
  const body = z.object({ quizId: z.string().uuid(), test: z.boolean().optional() }).parse(await req.json());
  const s = await createSession(host.id, body.quizId, { test: body.test });
  if (!s) throw new HttpError(404, "Quiz niet gevonden.");
  return json(s);
});
