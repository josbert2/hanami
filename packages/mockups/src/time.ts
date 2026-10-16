const DAY_MS = 86_400_000;
const capitalize = (text: string) => text.replace(/^./, (letter) => letter.toUpperCase());

export const dayKey = (at: number) => new Date(at || 0).toDateString();
export const dayLabel = (at: number) => {
  const date = new Date(at || 0);
  if (date.toDateString() === new Date().toDateString()) return "Hoy";
  if (date.toDateString() === new Date(Date.now() - DAY_MS).toDateString()) return "Ayer";
  return capitalize(date.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }));
};
export const timeLabel = (at: number) => new Date(at || 0).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
export const relativeTime = (at: number) => {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} d`;
};
