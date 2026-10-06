import { apiRequest } from "@/api/client";

// A preference lives in this browser and in the server's prefs.json, which syncs it to the other PCs and the legacy UI.
export const savePref = (key: string, value: unknown) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  try {
    localStorage.setItem(key, text);
  } catch {}
  void apiRequest("/prefs", { method: "PUT", body: { [key]: text } }).catch(() => {});
};
