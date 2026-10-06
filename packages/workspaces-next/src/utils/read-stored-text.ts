export const readStoredText = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
