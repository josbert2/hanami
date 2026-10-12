import type { CaptureRecord } from "@/types";
import { normalizeSearchText } from "@/utils/normalize-search-text";

export const searchableText = (record: CaptureRecord) =>
  normalizeSearchText(
    [record.name, record.notes, record.aiTitle, record.aiSummary, record.ocrText, record.pageUrl, ...record.tags, ...record.aiTags].filter(Boolean).join(" \n "),
  );

export const recordMatchesQuery = (record: CaptureRecord, query: string) => {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const text = searchableText(record);
  return terms.every((term) => text.includes(term));
};
