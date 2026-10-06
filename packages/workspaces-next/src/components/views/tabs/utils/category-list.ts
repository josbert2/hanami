import type { SavedTab } from "../tabs-types";

export const categoryList = (categories: string[], tabs: SavedTab[]) => [...new Set([...categories, ...tabs.flatMap((tab) => (tab.category ? [tab.category] : []))])];
