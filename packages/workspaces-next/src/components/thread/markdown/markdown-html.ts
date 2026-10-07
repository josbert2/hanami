import { chipifySources } from "./chipify-sources";
import { renderMarkdown } from "./render-markdown";

const CACHED_MESSAGES = 400;
const cache = new Map<string, string>();

export const markdownHtml = (source: string) => chipifySources(renderMarkdown(source, true));

// Finished messages keep their HTML across session switches, so reopening a thread doesn't parse and highlight it all
// again. The live answer stays on markdownHtml: its every partial text would only push real messages out.
export const cachedMarkdownHtml = (source: string) => {
  const hit = cache.get(source);
  if (hit !== undefined) {
    cache.delete(source);
    cache.set(source, hit);
    return hit;
  }
  const html = markdownHtml(source);
  cache.set(source, html);
  if (cache.size > CACHED_MESSAGES) cache.delete(cache.keys().next().value ?? "");
  return html;
};
