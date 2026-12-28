"use client";

import { useRef, useState } from "react";
import { ImagePlus, Music, Trash2, Upload, Video } from "lucide-react";
import { Button, cn, useToast } from "@/components/ui";
import { uploadFile } from "@/lib/api";

const ACCEPT = {
  image: "image/jpeg,image/png,image/webp",
  audio: "audio/mpeg,audio/wav,audio/x-wav,audio/wave,.mp3,.wav",
  video: "video/mp4,.mp4",
} as const;

const LABEL = { image: "Afbeelding", audio: "Audio", video: "Video" } as const;

export function MediaField({
  kind,
  value,
  onChange,
  label,
  compact,
  className,
}: {
  kind: "image" | "audio" | "video";
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const Icon = kind === "image" ? ImagePlus : kind === "audio" ? Music : Video;

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const m = await uploadFile(f, kind);
      onChange(m.id);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const src = value ? `/api/media/${value}` : null;
  return (
    <div className={cn("min-w-0", className)}>
      {label && <span className="mb-1.5 block text-sm font-medium text-fg/90">{label}</span>}
      <input ref={input} type="file" accept={ACCEPT[kind]} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {src ? (
        <div className={cn("group relative overflow-hidden rounded-xl bg-panel-2 ring-1 ring-line", compact ? "h-20" : "")}>
          {kind === "image" && <img src={src} alt="" className={cn("w-full object-contain", compact ? "h-20" : "max-h-48")} />}
          {kind === "audio" && <audio src={src} controls preload="metadata" className="w-full p-2" />}
          {kind === "video" && <video src={src} controls preload="metadata" className="max-h-48 w-full bg-black" />}
          <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <Button size="sm" className="!h-7 !px-2" onClick={() => input.current?.click()} loading={busy} aria-label={`${LABEL[kind]} vervangen`} title="Vervangen">
              <Upload className="size-3.5" />
            </Button>
            <Button size="sm" variant="danger" className="!h-7 !px-2 bg-panel" onClick={() => onChange(null)} aria-label={`${LABEL[kind]} verwijderen`} title="Verwijderen">
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void pick(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm text-muted transition-colors hover:border-volt hover:text-fg",
            compact ? "h-20 flex-col" : "h-16",
          )}
        >
          <Icon className="size-4" />
          {busy ? "Uploaden…" : `${LABEL[kind]} toevoegen`}
        </button>
      )}
    </div>
  );
}
