// The office lives in this browser (localStorage, read synchronously while rendering) and on the server
// (/api/office-store), so another browser opens the same office. Every write goes to both; opening the office first
// pulls the server's copy, and pushes up what only this browser had (offices built before the sync existed).
const SYNC_DEBOUNCE_MS = 400;
const OFFICE_KEY_PREFIX = "lens-office";
const timers = new Map<string, number>();
const resetters: (() => void)[] = [];

const toStored = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));
const fromStored = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
};

const pushToServer = (key: string, value: unknown) =>
  fetch(`/api/office-store/${encodeURIComponent(key)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ value }) }).catch(() => null);

export const persistOffice = (key: string, value: unknown) => {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, toStored(value));
  } catch {}
  window.clearTimeout(timers.get(key));
  timers.set(
    key,
    window.setTimeout(() => {
      timers.delete(key);
      void pushToServer(key, value ?? null);
    }, SYNC_DEBOUNCE_MS),
  );
};

// Stores that cache what they read from localStorage register here to re-read it after a pull.
export const onOfficeHydrated = (reset: () => void) => {
  resetters.push(reset);
};

export const hydrateOffice = async () => {
  const response = await fetch("/api/office-store").catch(() => null);
  if (!response?.ok) return false;
  const server: unknown = await response.json();
  if (!server || typeof server !== "object") return false;
  const entries = Object.entries(server);
  for (const [key, value] of entries) {
    try {
      localStorage.setItem(key, toStored(value));
    } catch {}
  }
  const onServer = new Set(entries.map(([key]) => key));
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key || !key.startsWith(OFFICE_KEY_PREFIX) || onServer.has(key)) continue;
    const raw = localStorage.getItem(key);
    if (raw !== null) void pushToServer(key, fromStored(raw));
  }
  for (const reset of resetters) reset();
  return true;
};

export const officeHydrationQuery = {
  queryKey: ["office-store", "hydrate"],
  queryFn: hydrateOffice,
  staleTime: Number.POSITIVE_INFINITY,
  retry: false,
};
