export const readStoredJson = <Value>(key: string, fallback: Value): Value => {
  try {
    const stored = localStorage.getItem(key);
    return stored === null ? fallback : JSON.parse(stored);
  } catch {
    return fallback;
  }
};
