const SITE_NAMES: Record<string, string> = { "github.com": "GitHub", "developer.mozilla.org": "MDN", "stackoverflow.com": "Stack Overflow", "npmjs.com": "npm", "www.npmjs.com": "npm", "docs.anthropic.com": "Anthropic", "en.wikipedia.org": "Wikipedia", "es.wikipedia.org": "Wikipedia", "youtube.com": "YouTube", "www.youtube.com": "YouTube" };

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};

export const siteName = (host: string) =>
  SITE_NAMES[host] ??
  host
    .replace(/^www\./, "")
    .split(".")
    .slice(-2, -1)[0]
    ?.replace(/^./, (letter) => letter.toUpperCase()) ??
  host;
