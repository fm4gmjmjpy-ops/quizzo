"use client";

/** Kleine fetch-helper met Nederlandse foutmeldingen */
export async function api<T = any>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: json !== undefined ? { "content-type": "application/json", ...(rest.headers ?? {}) } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      credentials: "same-origin",
    });
  } catch {
    throw new Error("Geen verbinding met de server. Controleer je internet.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined" && !url.includes("/api/auth/")) {
    window.location.href = "/host/login?next=" + encodeURIComponent(location.pathname);
  }
  if (!res.ok) throw new Error(data?.error ?? `Er ging iets mis (${res.status}).`);
  return data as T;
}

export async function uploadFile(file: File, kind?: "image" | "audio" | "video") {
  const fd = new FormData();
  fd.append("file", file);
  if (kind) fd.append("kind", kind);
  return api<{ id: string; url: string; kind: string; mime: string }>("/api/media", { method: "POST", body: fd });
}
