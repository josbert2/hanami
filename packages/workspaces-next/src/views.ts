export const VIEWS = ["workspaces", "summary", "mochi", "nala", "knowledge", "agents", "board", "panel", "office", "director", "tabs", "copy", "backgrounds", "fluent", "notes", "studio", "mockups", "doop", "riser", "transfer", "attachments", "ecosistema", "settings"] as const;

export type View = (typeof VIEWS)[number];

export const isView = (value: string): value is View => VIEWS.some((view) => view === value);
