const MODIFIER_KEYS = ["Control", "Meta", "Shift", "Alt"];

export const bindingOfEvent = (event: KeyboardEvent) => {
  if (MODIFIER_KEYS.includes(event.key)) return "";
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push("Mod");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  parts.push(event.key.length === 1 ? event.key.toUpperCase() : event.key);
  return parts.join("+");
};
