import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";

// Links (el acortador): los links cortos viven en Lens Sync (links.mjs) y pasan por el servidor local (/api/links). Un
// envío acortado guarda solo su destino sin llave: la llave queda en este equipo (localStorage) y viaja después del #.

export interface ShortLink {
  id: string;
  url: string;
  kind: "url" | "envio";
  tags: string[];
  comments: string;
  title: string;
  description: string;
  image: string;
  qrColor: string;
  qrLogo: boolean;
  hasPassword: boolean;
  expiresAt: number | null;
  clicks: number;
  lastClickAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface LinkStats {
  days: number[];
  referers: [string, number][];
  devices: [string, number][];
}

export interface LinkPreview {
  title: string;
  description: string;
  image: string;
  icon: string;
}

export interface LinkChanges {
  url?: string;
  slug?: string;
  kind?: "url" | "envio";
  tags?: string[];
  comments?: string;
  title?: string;
  description?: string;
  image?: string;
  qrColor?: string;
  qrLogo?: boolean;
  expiresAt?: number | null;
  password?: string | null;
}

export const linksQuery = queryOptions({
  queryKey: ["links"],
  queryFn: ({ signal }) => apiRequest<{ base: string; links: ShortLink[] }>("/links", { signal }),
  staleTime: 15_000,
  refetchInterval: 30_000,
});

export const linkQuery = (id: string) =>
  queryOptions({
    queryKey: ["links", id],
    queryFn: ({ signal }) => apiRequest<{ base: string; link: ShortLink; stats: LinkStats }>(`/links/${encodeURIComponent(id)}`, { signal }),
  });

export const createLink = (changes: LinkChanges) => apiRequest<{ base: string; link: ShortLink }>("/links", { method: "POST", body: changes });
export const updateLink = (id: string, changes: LinkChanges) => apiRequest<{ base: string; link: ShortLink }>(`/links/${encodeURIComponent(id)}`, { method: "PATCH", body: changes });
export const deleteLink = (id: string) => apiRequest(`/links/${encodeURIComponent(id)}`, { method: "DELETE" });
export const fetchPreview = (url: string) => apiRequest<LinkPreview>(`/links/preview?url=${encodeURIComponent(url)}`);

export const iconSrc = (url: string) => `/api/links/icon?url=${encodeURIComponent(url)}`;
export const qrSrc = (text: string, color: string) => `/api/links/qr?text=${encodeURIComponent(text)}&color=${encodeURIComponent(color)}`;

const KEYS_STORAGE = "links-envio-keys";
const readKeys = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(KEYS_STORAGE) ?? "{}");
  } catch {
    return {};
  }
};
const saveKey = (id: string, key: string) => localStorage.setItem(KEYS_STORAGE, JSON.stringify({ ...readKeys(), [id]: key }));

/** The short link as it's shared: <sync>/l/<id>, plus the key after # for an envío made on this PC. */
export const shortUrl = (base: string, link: Pick<ShortLink, "id" | "kind">) => {
  const key = link.kind === "envio" ? readKeys()[link.id] : undefined;
  return `${base.replace(/\/$/, "")}/l/${link.id}${key ? `#${key}` : ""}`;
};

export const hasEnvioKey = (id: string) => Boolean(readKeys()[id]);

/** Enviar seguro → Acortar: «<sync>/s/#<id>.<key>» becomes «<sync>/l/<slug>#<key>», with the destination keyless. */
export const shortenEnvio = async (longUrl: string, title: string) => {
  const parsed = new URL(longUrl);
  const [shareId, key] = parsed.hash.slice(1).split(".");
  if (!shareId || !key) throw new Error("Ese link de envío está incompleto");
  const { base, link } = await createLink({ url: `${parsed.origin}/s/?i=${shareId}`, kind: "envio", comments: title });
  saveKey(link.id, key);
  return shortUrl(base, link);
};

export const displayHost = (url: string) => {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname === "/" ? "" : parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
};
