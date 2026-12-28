import { buildResults } from "@/server/results";
import { handle, json, requireHost } from "@/server/http";
import { ownedEngine } from "@/server/session-access";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const host = await requireHost();
  const { id } = await ctx.params;
  return json(buildResults(await ownedEngine(id, host.id)));
});
