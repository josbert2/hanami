// Checks a link before it becomes a saved tab. Shared by the Pestañas box (live hint while you type) and the
// server (which has the last word), so both say the same thing about the same text.
const TRACKING_PARAMS = /^(utm_\w+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|ref_src)$/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const DOMAIN = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const LOCAL_HOST = /^(localhost|[\w-]+\.(localhost|local|test))$/i;
const MAX_LENGTH = 2048;

// What in a pasted text is meant as a link: anything with a scheme, starting with www., or shaped like dominio.tld/…
const LOOKS_LIKE_LINK = /^([a-z][a-z0-9+.-]*:\/\/|www\.|https?[:/])|^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#]|$)|^localhost(:\d+)?([/?#]|$)/i;

const trimEdges = (raw) => {
  let text = String(raw ?? "").trim().replace(/^[<("'«]+/, "");
  // Trailing punctuation from a sentence ("mira https://x.com/a.") is not part of the link; a ")" stays if it closes one.
  for (;;) {
    const last = text.at(-1);
    const unbalanced = last === ")" && text.split(")").length > text.split("(").length;
    if (!last || (!`.,;:!?»"'>]}`.includes(last) && !unbalanced)) break;
    text = text.slice(0, -1);
  }
  return text;
};

// { ok: true, url } with the cleaned link, or { ok: false, reason } in plain words.
export const checkTabUrl = (raw) => {
  let text = trimEdges(raw);
  if (!text) return { ok: false, reason: "Está vacía" };
  if (/\s/.test(text)) return { ok: false, reason: "Tiene espacios" };
  if (text.length > MAX_LENGTH) return { ok: false, reason: "Es demasiado larga" };
  if (/^https?[:/]/i.test(text) && !/^https?:\/\//i.test(text)) return { ok: false, reason: "Revisa el comienzo: debería ser https://" };
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = `https://${text}`;
  let url;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, reason: "No es una URL válida" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, reason: `Solo se guardan links http o https, no ${url.protocol.replace(":", "")}` };
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host) return { ok: false, reason: "Falta el dominio" };
  if (!LOCAL_HOST.test(host) && !IPV4.test(host) && !host.includes(":")) {
    if (!host.includes(".")) return { ok: false, reason: `Falta el dominio: «${host}» no termina en .com, .cl…` };
    if (!DOMAIN.test(host)) return { ok: false, reason: `«${host}» no es un dominio válido` };
  }
  if (IPV4.test(host) && host.split(".").some((part) => Number(part) > 255)) return { ok: false, reason: `«${host}» no es una IP válida` };
  if (url.username || url.password) return { ok: false, reason: "Trae usuario y contraseña dentro del link" };
  for (const key of [...url.searchParams.keys()]) if (TRACKING_PARAMS.test(key)) url.searchParams.delete(key);
  return { ok: true, url: url.toString() };
};

// Two links are the same tab when they only differ in www., a trailing slash or the #fragment.
export const tabUrlKey = (value) => {
  try {
    const url = new URL(value);
    return `${url.hostname.replace(/^www\./, "").toLowerCase()}${url.port ? `:${url.port}` : ""}${url.pathname.replace(/\/+$/, "")}${url.search}`;
  } catch {
    return String(value);
  }
};

// Splits pasted text into the links it meant, each one checked. Plain words are left out: they are a search.
export const readTabLinks = (text) =>
  String(text ?? "")
    .split(/\s+/)
    .map(trimEdges)
    .filter((token) => LOOKS_LIKE_LINK.test(token))
    .map((token) => ({ text: token, ...checkTabUrl(token) }));
