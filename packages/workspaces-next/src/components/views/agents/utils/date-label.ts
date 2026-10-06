export const dateLabel = (at: number | undefined) =>
  at
    ? new Date(at).toLocaleDateString("es", { day: "numeric", month: "short" }).replace(".", "")
    : "";
