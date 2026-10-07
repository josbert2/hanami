// A preference lives in this browser; the prefs mirror sends it to the server's prefs, which syncs it to the other PCs
// and the legacy UI.
export const savePref = (key: string, value: unknown) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  try {
    localStorage.setItem(key, text);
  } catch {}
};
