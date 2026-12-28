import crypto from "node:crypto";
import { q } from "./db";

export type MediaKind = "image" | "audio" | "video";

const ALLOWED: Record<string, MediaKind> = {
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
  "image/gif": "image",
  "image/svg+xml": "image",
  "audio/mpeg": "audio",
  "audio/wav": "audio",
  "audio/ogg": "audio",
  "audio/mp4": "audio",
  "audio/aac": "audio",
  "audio/webm": "audio",
  "video/mp4": "video",
  "video/webm": "video",
  "video/quicktime": "video",
};

export const ACCEPT_ATTR: Record<MediaKind, string> = {
  image: "image/jpeg,image/png,image/webp,image/gif",
  audio: "audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/aac,.mp3,.wav,.m4a,.ogg",
  video: "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov",
};

/** Bepaal het echte bestandstype op basis van de inhoud (niet de bestandsnaam) */
export function sniffMime(buf: Buffer): string | null {
  const b = buf;
  const hex = (start: number, len: number) => b.subarray(start, start + len).toString("hex");
  const ascii = (start: number, len: number) => b.subarray(start, start + len).toString("latin1");
  if (b.length < 12) return null;
  if (hex(0, 3) === "ffd8ff") return "image/jpeg";
  if (hex(0, 8) === "89504e470d0a1a0a") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  if (ascii(0, 4) === "GIF8") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE") return "audio/wav";
  if (ascii(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  if (ascii(0, 4) === "OggS") return "audio/ogg";
  if (hex(0, 4) === "1a45dfa3") return "video/webm";
  if (ascii(4, 4) === "ftyp") {
    const brand = ascii(8, 4);
    if (brand === "M4A " || brand === "M4B ") return "audio/mp4";
    if (brand === "qt  ") return "video/quicktime";
    return "video/mp4";
  }
  return null;
}

export function maxUploadBytes() {
  return Number(process.env.MAX_UPLOAD_MB ?? 40) * 1024 * 1024;
}

export class UploadError extends Error {}

export async function storeMedia(opts: { hostId: string | null; sessionId?: string | null; buf: Buffer; filename: string; temporaryHours?: number; expect?: MediaKind }) {
  const { buf } = opts;
  if (!buf.length) throw new UploadError("Het bestand is leeg.");
  if (buf.length > maxUploadBytes()) throw new UploadError(`Het bestand is te groot (maximaal ${process.env.MAX_UPLOAD_MB ?? 40} MB).`);
  const mime = sniffMime(buf);
  if (!mime || !ALLOWED[mime]) throw new UploadError("Dit bestandstype wordt niet ondersteund. Gebruik JPG, PNG, WebP, MP3, WAV of MP4.");
  const kind = ALLOWED[mime];
  if (opts.expect && opts.expect !== kind) throw new UploadError(`Verwacht een ${opts.expect === "image" ? "afbeelding" : opts.expect === "audio" ? "audiobestand" : "video"}.`);
  const id = crypto.randomUUID();
  const temporary = !!opts.temporaryHours;
  await q(
    `INSERT INTO media(id, host_id, session_id, kind, mime, filename, size_bytes, data, temporary, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, CASE WHEN $9 THEN now() + ($10 || ' hours')::interval ELSE NULL END)`,
    [id, opts.hostId, opts.sessionId ?? null, kind, mime, opts.filename.slice(0, 200), buf.length, buf, temporary, String(opts.temporaryHours ?? 0)],
  );
  return { id, kind, mime, size: buf.length, url: `/api/media/${id}` };
}

/** Verwijder verlopen tijdelijke bestanden (teamfoto's) */
export async function cleanupExpiredMedia() {
  const rows = await q(`DELETE FROM media WHERE temporary AND expires_at < now() RETURNING id`);
  return rows.length;
}
