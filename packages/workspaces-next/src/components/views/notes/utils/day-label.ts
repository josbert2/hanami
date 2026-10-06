import { DAY_MS } from "../notes-constants";

const capitalize = (text: string) => text.replace(/^./, (letter) => letter.toUpperCase());

export const dayKey = (at: number | undefined) => new Date(at || 0).toDateString();

export const dayLabel = (at: number | undefined) => {
  const date = new Date(at || 0);
  const longDate = date.toLocaleDateString("es", { day: "numeric", month: "long" });
  if (date.toDateString() === new Date().toDateString()) return `Hoy, ${longDate}`;
  if (date.toDateString() === new Date(Date.now() - DAY_MS).toDateString()) return `Ayer, ${longDate}`;
  return capitalize(date.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" }));
};

export const timeLabel = (at: number | undefined) => new Date(at || 0).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

export const whenLong = (at: number | null | undefined) => `${dayLabel(at ?? undefined).replace(/^./, (letter) => letter.toLowerCase())} · ${timeLabel(at ?? undefined)}`;
