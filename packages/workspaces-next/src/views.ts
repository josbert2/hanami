export const VIEWS = ["workspaces", "summary", "mochi", "knowledge", "agents", "board", "panel", "office", "tabs", "copy", "backgrounds", "notes", "transfer", "attachments", "settings"] as const;

export type View = (typeof VIEWS)[number];

export const isView = (value: string): value is View => VIEWS.some((view) => view === value);
