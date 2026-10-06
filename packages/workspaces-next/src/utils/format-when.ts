const DAY_MS = 86_400_000;

export const formatWhen = (timestamp: number) => {
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  const dayDiff = Math.round((new Date(timestamp).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY_MS);
  if (dayDiff === 0) return `hoy ${time}`;
  if (dayDiff === -1) return `ayer ${time}`;
  if (dayDiff === 1) return `mañana ${time}`;
  if (dayDiff > 1 && dayDiff < 7) return `el ${date.toLocaleDateString("es", { weekday: "long" })} ${time}`;
  return `${date.toLocaleDateString("es", { day: "numeric", month: "short" })} ${time}`;
};
