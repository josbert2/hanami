// Serves a local project through other localhost ports so its session survives inside the Lens app.
// WebKitGTK drops every `Secure` cookie that arrives over http (localhost included), and the `__Host-`/`__Secure-`
// prefixes demand `Secure`, so a login like Wasin's never sticks. On the way back the proxy drops `Secure` and
// renames those prefixes; on the way in it restores the real names, so the project sees its own cookies untouched.
// A page that calls other local servers by absolute URL (Wasin's API on :8010) gets those URLs rewritten to their
// own proxies, started on demand at the same offset, so every local call goes through one.
// Usage: node session-proxy.mjs <target-url> <listen-port>
import { createServer, request } from "node:http";
import { connect } from "node:net";

const PORT_OFFSET = 40000;
const MAX_PORT = 65535;
const PREFIX_RENAMES = [
  ["__Host-", "lens-host--"],
  ["__Secure-", "lens-secure--"],
];
const REWRITTEN_CONTENT = /javascript|html|css/i;
const LOCAL_ORIGIN = /http:\/\/(?:localhost|127\.0\.0\.1):(\d{2,5})/g;

// Rewritten files by target URL, with the ETag they came with: revalidating ours keeps Vite from re-sending and
// the proxy from rewriting what did not change.
const rewrittenCache = new Map();

// proxy origin → target origin, for every server this process runs.
const targetByProxyOrigin = new Map();
const proxyByTargetOrigin = new Map();

const restoreCookieNames = (cookieHeader) =>
  PREFIX_RENAMES.reduce(
    (header, [realPrefix, storedPrefix]) => header.replace(new RegExp(`(^|;\\s*)${storedPrefix}`, "g"), `$1${realPrefix}`),
    cookieHeader,
  );

const relaxSetCookie = (setCookie) => {
  const withoutSecure = setCookie.replace(/;\s*secure\s*(?=;|$)/gi, "");
  const renamed = PREFIX_RENAMES.find(([realPrefix]) => withoutSecure.startsWith(realPrefix));
  return renamed ? renamed[1] + withoutSecure.slice(renamed[0].length) : withoutSecure;
};

const toTargetUrl = (url) => {
  for (const [proxyOrigin, targetOrigin] of targetByProxyOrigin) {
    if (url.startsWith(proxyOrigin)) return targetOrigin + url.slice(proxyOrigin.length);
  }
  return url;
};

const toProxyUrl = (url) => {
  for (const [targetOrigin, proxyOrigin] of proxyByTargetOrigin) {
    if (url.startsWith(targetOrigin)) return proxyOrigin + url.slice(targetOrigin.length);
  }
  return url;
};

const rewriteLocalOrigins = (text) =>
  text.replace(LOCAL_ORIGIN, (localOrigin, port) => {
    const proxyPort = Number(port) + PORT_OFFSET;
    if (proxyPort > MAX_PORT) return localOrigin;
    serve(`http://localhost:${port}`, proxyPort);
    return `http://localhost:${proxyPort}`;
  });

// Each project believes it is talking to itself: same Host, Origin, Referer and cookie names as when opened directly.
const toUpstreamHeaders = (headers, target) => {
  const upstreamHeaders = { ...headers, host: target.host, "accept-encoding": "identity" };
  // A 304 would make the browser reuse a copy saved before its URLs were rewritten.
  delete upstreamHeaders["if-none-match"];
  delete upstreamHeaders["if-modified-since"];
  if (upstreamHeaders.origin) upstreamHeaders.origin = toTargetUrl(upstreamHeaders.origin);
  if (upstreamHeaders.referer) upstreamHeaders.referer = toTargetUrl(upstreamHeaders.referer);
  if (upstreamHeaders.cookie) upstreamHeaders.cookie = restoreCookieNames(upstreamHeaders.cookie);
  return upstreamHeaders;
};

const toBrowserHeaders = (headers) => {
  const browserHeaders = { ...headers };
  if (browserHeaders["set-cookie"]) browserHeaders["set-cookie"] = browserHeaders["set-cookie"].map(relaxSetCookie);
  if (browserHeaders.location) browserHeaders.location = toProxyUrl(browserHeaders.location);
  const allowedOrigin = browserHeaders["access-control-allow-origin"];
  if (allowedOrigin && allowedOrigin !== "*") browserHeaders["access-control-allow-origin"] = toProxyUrl(allowedOrigin);
  return browserHeaders;
};

const serve = (targetUrl, listenPort) => {
  const proxyOrigin = `http://localhost:${listenPort}`;
  if (targetByProxyOrigin.has(proxyOrigin)) return;
  const target = new URL(targetUrl);
  targetByProxyOrigin.set(proxyOrigin, target.origin);
  proxyByTargetOrigin.set(target.origin, proxyOrigin);
  if (target.hostname === "localhost") proxyByTargetOrigin.set(`http://127.0.0.1:${target.port}`, proxyOrigin);

  const server = createServer((incoming, outgoing) => {
    const cacheKey = `${target.origin}${incoming.url}`;
    const cached = incoming.method === "GET" ? rewrittenCache.get(cacheKey) : undefined;
    const upstreamHeaders = toUpstreamHeaders(incoming.headers, target);
    if (cached) upstreamHeaders["if-none-match"] = cached.etag;
    const upstream = request(
      {
        hostname: target.hostname,
        port: target.port || 80,
        path: incoming.url,
        method: incoming.method,
        headers: upstreamHeaders,
      },
      (response) => {
        if (cached && response.statusCode === 304) {
          response.resume();
          outgoing.writeHead(200, cached.headers);
          outgoing.end(cached.body);
          return;
        }
        const headers = toBrowserHeaders(response.headers);
        if (!REWRITTEN_CONTENT.test(headers["content-type"] ?? "")) {
          outgoing.writeHead(response.statusCode ?? 502, headers);
          response.pipe(outgoing);
          return;
        }
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        const etag = response.headers.etag;
        response.on("end", () => {
          const body = Buffer.from(rewriteLocalOrigins(Buffer.concat(chunks).toString("utf8")));
          delete headers["content-length"];
          delete headers["transfer-encoding"];
          headers["content-length"] = String(body.length);
          headers["cache-control"] = "no-store";
          delete headers.etag;
          delete headers["last-modified"];
          outgoing.writeHead(response.statusCode ?? 502, headers);
          outgoing.end(body);
          if (etag && response.statusCode === 200 && incoming.method === "GET") rewrittenCache.set(cacheKey, { etag, headers, body });
        });
      },
    );
    upstream.on("error", () => {
      if (!outgoing.headersSent) outgoing.writeHead(502);
      outgoing.end();
    });
    incoming.pipe(upstream);
  });

  // Dev servers push reloads over websockets (Vite's HMR); those upgrades pass through as raw sockets.
  server.on("upgrade", (incoming, socket, head) => {
    const upstream = connect(Number(target.port || 80), target.hostname, () => {
      const headerLines = Object.entries(toUpstreamHeaders(incoming.headers, target)).flatMap(([name, value]) =>
        (Array.isArray(value) ? value : [value]).map((headerValue) => `${name}: ${headerValue}`),
      );
      upstream.write(`${incoming.method} ${incoming.url} HTTP/${incoming.httpVersion}\r\n${headerLines.join("\r\n")}\r\n\r\n`);
      if (head.length) upstream.write(head);
      socket.pipe(upstream).pipe(socket);
    });
    upstream.on("error", () => socket.destroy());
    socket.on("error", () => upstream.destroy());
  });

  // Another project's proxy may already own this port for the same target; that one serves it just as well.
  server.on("error", () => {});
  server.listen(listenPort);
};

serve(process.argv[2], Number(process.argv[3]));
