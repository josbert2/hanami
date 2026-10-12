const timeFormatter = new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" });
const dateFormatter = new Intl.DateTimeFormat("es", { day: "numeric", month: "short" });

export const formatCaptureTime = (timestampMs: number) => {
  const captureDate = new Date(timestampMs);
  const isToday = captureDate.toDateString() === new Date().toDateString();
  return isToday ? `Hoy, ${timeFormatter.format(captureDate)}` : `${dateFormatter.format(captureDate)}, ${timeFormatter.format(captureDate)}`;
};
