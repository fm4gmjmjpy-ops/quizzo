import { createPsmrQuiz } from "@/server/psmr";
import { handle, json, requireHost } from "@/server/http";

/** Maakt een nieuwe kopie van De Grote Huize PSMR Oud & Nieuw Pubquiz 2026 */
export const POST = handle(async () => {
  const host = await requireHost();
  const id = await createPsmrQuiz(host.id);
  return json({ id });
});
