import type { ReactNode } from "react";

export type CheckTone = "" | "ok" | "warn" | "bad";

export interface SavedTab {
  id: string;
  url: string;
  title: string;
  description?: string;
  favicon?: string;
  image?: string;
  siteName?: string;
  purpose?: string;
  category?: string;
  tags?: string[];
  state?: "leyendo" | "pensando" | "listo" | "sin-ia";
}

export interface TabsResponse {
  tabs: SavedTab[];
  categories?: string[];
}

export interface InvalidLink {
  text: string;
  reason: string;
}

export interface ValidLink {
  text: string;
  url: string;
}

export interface DuplicateLink extends ValidLink {
  tab: SavedTab;
}

export interface SortedLinks {
  fresh: ValidLink[];
  duplicates: DuplicateLink[];
  invalid: InvalidLink[];
  total: number;
}

export interface TabDuplicate {
  id: string;
  url: string;
  title: string;
}

export interface SaveTabsResult {
  created: SavedTab[];
  duplicates: TabDuplicate[];
  invalid?: InvalidLink[];
}

export interface SaveOutcome extends SortedLinks {
  saved: number;
  failed: boolean;
}

export interface TabsFilter {
  category: string | null;
  tag: string | null;
  query: string;
}

export interface CheckMessage {
  tone: CheckTone;
  content: ReactNode;
}
