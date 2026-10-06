export const resolveScheme = (scheme: string) => (scheme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : scheme);
