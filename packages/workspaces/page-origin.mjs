// A page's origin, for matching it to its workspace: 127.0.0.1, [::1] and 0.0.0.0 count as localhost (same app, same
// port), so http://127.0.0.1:3010 finds the workspace whose dev URL is http://localhost:3010. Protocol and port stay.
// "" when the value isn't a URL.
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

export const normalizeOrigin = (value) => {
  try {
    const url = new URL(String(value ?? ""));
    if (LOOPBACK_HOSTS.has(url.hostname)) url.hostname = "localhost";
    return url.origin === "null" ? "" : url.origin;
  } catch {
    return "";
  }
};
