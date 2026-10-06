import { readTabLinks, tabUrlKey } from "@legacy-ui/tab-url.js";
import type { DuplicateLink, InvalidLink, SavedTab, SortedLinks, ValidLink } from "../tabs-types";

export const sortLinks = (text: string, tabs: SavedTab[]): SortedLinks => {
  const savedByKey = new Map(tabs.map((tab) => [tabUrlKey(tab.url), tab]));
  const seen = new Set<string>();
  const fresh: ValidLink[] = [];
  const duplicates: DuplicateLink[] = [];
  const invalid: InvalidLink[] = [];
  for (const link of readTabLinks(text)) {
    if (!link.ok || !link.url) {
      invalid.push({ text: link.text, reason: link.reason ?? "" });
      continue;
    }
    const key = tabUrlKey(link.url);
    if (seen.has(key)) continue;
    seen.add(key);
    const saved = savedByKey.get(key);
    if (saved) duplicates.push({ text: link.text, url: link.url, tab: saved });
    else fresh.push({ text: link.text, url: link.url });
  }
  return { fresh, duplicates, invalid, total: fresh.length + duplicates.length + invalid.length };
};
