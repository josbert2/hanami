// Playground de Contraseñas: un sitio falso con los logins típicos para probar la extensión (llenar, guardar, PIN).
// node packages/lens-newtab/playground/server.mjs → http://localhost:4341. Sin dependencias; nada se guarda acá.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PORT = Number(process.env.PLAYGROUND_PORT ?? 4341);
const DIRECTORY = new URL(".", import.meta.url).pathname;
// The only accounts this fake site accepts; any other password fails like a real site would.
const ACCOUNTS = { "ana@prueba.com": "clave-ana-123", "beto@prueba.com": "clave-beto-456", admin: "admin-789" };

const page = (title, body) => `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><link rel="stylesheet" href="/estilo.css"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><meta property="og:site_name" content="Playground de Contraseñas"><body><main>${body}<p class="volver"><a href="/">← Todos los casos</a></p></main></body></html>`;

const readForm = (request) =>
  new Promise((resolve) => {
    let raw = "";
    request.on("data", (chunk) => (raw += chunk));
    request.on("end", () => resolve(Object.fromEntries(new URLSearchParams(raw))));
  });

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  if (request.method === "POST" && url.pathname === "/entrar") {
    const form = await readForm(request);
    const isRight = ACCOUNTS[form.usuario] && ACCOUNTS[form.usuario] === form.clave;
    response.writeHead(isRight ? 200 : 401, { "Content-Type": "text/html; charset=utf-8" });
    return response.end(
      isRight
        ? page("Adentro", `<h1>Adentro como ${form.usuario}</h1><p>Si la extensión no tenía este login, ahora debería ofrecer guardarlo (arriba a la derecha).</p>`)
        : page("No entraste", `<h1>Usuario o contraseña incorrectos</h1><p>La página cambió igual: si la extensión ofrece guardar, es una contraseña equivocada (en un sitio real pasaría lo mismo).</p><p><a href="/clasico.html">Volver a intentar</a></p>`),
    );
  }
  if (request.method === "POST" && url.pathname === "/registro") {
    const form = await readForm(request);
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return response.end(page("Cuenta creada", `<h1>Cuenta creada para ${form.usuario}</h1><p>La extensión debería ofrecer guardar la contraseña nueva.</p>`));
  }
  const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (!/^[\w-]+\.(html|css|js|svg)$/.test(file)) {
    response.writeHead(404);
    return response.end("No existe");
  }
  try {
    const body = readFileSync(join(DIRECTORY, file));
    const type = file.endsWith(".css") ? "text/css; charset=utf-8" : file.endsWith(".js") ? "text/javascript; charset=utf-8" : file.endsWith(".svg") ? "image/svg+xml" : "text/html; charset=utf-8";
    response.writeHead(200, { "Content-Type": type });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("No existe");
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Playground de Contraseñas en http://localhost:${PORT}`));
