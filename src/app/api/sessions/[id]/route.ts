import { q } from "@/server/db";
import { evictEngine } from "@/server/registry";
import { handle, json, requireHost } from "@/server/http";
import { ownedEngine } from "@/server/session-access";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const e = await ownedEngine(id, host.id);
  return json({ id: e.id, code: e.code, displayKey: e.displayKey, title: e.title, phase: e.state.phase, isTest: e.isTest, quizId: e.quizId });
});

/** Archiveren: de sessie verdwijnt uit de lijst, resultaten blijven bewaard in de database */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  const e = await ownedEngine(id, host.id);
  await e.saveNow();
  await q(`UPDATE sessions SET status = 'archived' WHERE id = $1`, [id]);
  evictEngine(id);
  return json({ ok: true });
});
