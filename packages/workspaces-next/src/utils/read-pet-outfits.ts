// The pet's accessories as saved in the appearance prefs (mochiPetOutfits, comma separated).
export const readPetOutfits = (values: Record<string, string | number>) =>
  String(values.mochiPetOutfits ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
