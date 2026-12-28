import { storeMedia, UploadError, type MediaKind } from "@/server/media";
import { handle, HttpError, json, requireHost } from "@/server/http";

export const POST = handle(async (req: Request) => {
  const host = await requireHost();
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Kies een bestand.");
  const expect = (form.get("kind") as MediaKind | null) ?? undefined;
  try {
    const m = await storeMedia({ hostId: host.id, buf: Buffer.from(await file.arrayBuffer()), filename: file.name, expect: expect || undefined });
    return json(m);
  } catch (e) {
    if (e instanceof UploadError) throw new HttpError(400, e.message);
    throw e;
  }
});
