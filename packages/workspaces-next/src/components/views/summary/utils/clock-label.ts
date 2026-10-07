export const clockLabel = (timestamp: number) => new Date(timestamp).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
