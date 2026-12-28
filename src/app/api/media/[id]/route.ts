import { q1 } from "@/server/db";

/** Media serveren met ondersteuning voor Range-verzoeken (nodig voor video/audio op Safari) */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Niet gevonden", { status: 404 });
  const meta = await q1<{ mime: string; size_bytes: number; temporary: boolean }>(`SELECT mime, size_bytes, temporary FROM media WHERE id = $1`, [id]);
  if (!meta) return new Response("Niet gevonden", { status: 404 });
  const size = meta.size_bytes;
  const cache = meta.temporary ? "private, max-age=600" : "public, max-age=31536000, immutable";
  const range = req.headers.get("range");
  const baseHeaders: Record<string, string> = {
    "content-type": meta.mime,
    "accept-ranges": "bytes",
    "cache-control": cache,
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  };
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    let start = m && m[1] ? Number(m[1]) : 0;
    let end = m && m[2] ? Number(m[2]) : size - 1;
    if (m && !m[1] && m[2]) {
      start = Math.max(0, size - Number(m[2]));
      end = size - 1;
    }
    end = Math.min(end, size - 1, start + 8 * 1024 * 1024 - 1);
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    const row = await q1<{ chunk: Buffer }>(`SELECT substring(data from $2 for $3) AS chunk FROM media WHERE id = $1`, [id, start + 1, end - start + 1]);
    return new Response(new Uint8Array(row!.chunk), {
      status: 206,
      headers: { ...baseHeaders, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }
  const row = await q1<{ data: Buffer }>(`SELECT data FROM media WHERE id = $1`, [id]);
  return new Response(new Uint8Array(row!.data), { headers: { ...baseHeaders, "content-length": String(size) } });
}

export async function HEAD(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const meta = await q1<{ mime: string; size_bytes: number }>(`SELECT mime, size_bytes FROM media WHERE id = $1`, [id]);
  if (!meta) return new Response(null, { status: 404 });
  return new Response(null, { headers: { "content-type": meta.mime, "content-length": String(meta.size_bytes), "accept-ranges": "bytes" } });
}
