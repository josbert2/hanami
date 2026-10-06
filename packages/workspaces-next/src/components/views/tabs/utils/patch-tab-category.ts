import type { SavedTab } from "../tabs-types";

// The shared api client has no PATCH, and the server only edits a tab through PATCH.
export const patchTabCategory = async (id: string, category: string): Promise<SavedTab> => {
  const response = await fetch(`/api/tabs/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category }) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `Error ${response.status}`);
  return data;
};
