export const afkClock = (time = Date.now()) => new Date(time).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
