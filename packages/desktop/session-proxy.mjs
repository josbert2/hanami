// Serves a local project through another localhost port so its session survives inside the Lens app.
// WebKitGTK drops every `Secure` cookie that arrives over http (localhost included), and the `__Host-`/`__Secure-`
// prefixes demand `Secure`, so a login like Wasin's never sticks. On the way back the proxy drops `Secure` and
// renames those prefixes; on the way in it restores the real names, so the project sees its own cookies untouched.
// Usage: node session-proxy.mjs <target-url> <listen-port>
import { request } from "node:http";
import { createServer } from "node:http";
import { connect } from "node:net";

const target = new URL(process.argv[2]);
const listenPort = Number(process.argv[3]);
const proxyOrigin = `http://localhost:${listenPort}`;
const PREFIX_RENAMES = [
  ["__Host-", "lens-host--"],
  ["__Secure-", "lens-secure--"],
];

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

// The project believes it is talking to itself: same Host, Origin and Referer as when opened directly.
const toUpstreamHeaders = (headers) => {
  const upstreamHeaders = { ...headers, host: target.host };
  if (upstreamHeaders.origin === proxyOrigin) upstreamHeaders.origin = target.origin;
  if (upstreamHeaders.referer?.startsWith(proxyOrigin)) upstreamHeaders.referer = target.origin + upstreamHeaders.referer.slice(proxyOrigin.length);
  if (upstreamHeaders.cookie) upstreamHeaders.cookie = restoreCookieNames(upstreamHeaders.cookie);
  return upstreamHeaders;
};

const server = createServer((incoming, outgoing) => {
  const upstream = request(
    { hostname: target.hostname, port: target.port || 80, path: incoming.url, method: incoming.method, headers: toUpstreamHeaders(incoming.headers) },
    (response) => {
      const headers = { ...response.headers };
      if (headers["set-cookie"]) headers["set-cookie"] = headers["set-cookie"].map(relaxSetCookie);
      if (headers.location?.startsWith(target.origin)) headers.location = proxyOrigin + headers.location.slice(target.origin.length);
      outgoing.writeHead(response.statusCode ?? 502, headers);
      response.pipe(outgoing);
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
    const headerLines = Object.entries(toUpstreamHeaders(incoming.headers)).flatMap(([name, value]) =>
      (Array.isArray(value) ? value : [value]).map((headerValue) => `${name}: ${headerValue}`),
    );
    upstream.write(`${incoming.method} ${incoming.url} HTTP/${incoming.httpVersion}\r\n${headerLines.join("\r\n")}\r\n\r\n`);
    if (head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});

server.listen(listenPort);
