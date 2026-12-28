import { getEngine } from "./registry";
import { HttpError } from "./http";

export async function ownedEngine(sessionId: string, hostId: string) {
  const e = await getEngine(sessionId);
  if (!e || e.hostId !== hostId) throw new HttpError(404, "Spelsessie niet gevonden.");
  return e;
}
