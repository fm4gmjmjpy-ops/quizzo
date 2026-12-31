import { createBolognaQuiz } from "@/server/bologna";
import { handle, json, requireHost } from "@/server/http";

/** Maakt een nieuwe kopie van La Grande Notte – Bologna New Year's Eve Quiz 2026 */
export const POST = handle(async () => {
  const host = await requireHost();
  const id = await createBolognaQuiz(host.id);
  return json({ id });
});
