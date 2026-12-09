// The page for a React file (a mockup.tsx or a catalog component): plain HTML that loads the file from Lens Mockups'
// Vite server (:4371), which compiles it and keeps it updated live while an agent edits it. The page itself stays on
// Workspaces' origin, so the views can still read its frames (data-frame) like they do with an HTML mockup.
const RENDER_ORIGIN = process.env.LENS_MOCKUPS_ORIGIN ?? "http://127.0.0.1:4371";
export const REACT_PAGE_MARK = "<!-- lens:react -->";

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);

export const reactPage = ({ file, title, exportName = "default" }) => {
  const moduleUrl = JSON.stringify(`${RENDER_ORIGIN}/@fs${file}`);
  return `<!doctype html>
${REACT_PAGE_MARK}
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<script type="module" src="${RENDER_ORIGIN}/@vite/client"></script>
<script type="module">
import RefreshRuntime from "${RENDER_ORIGIN}/@react-refresh";
RefreshRuntime.injectIntoGlobalHook(window);
window.$RefreshReg$ = () => {};
window.$RefreshSig$ = () => (type) => type;
window.__vite_plugin_react_preamble_installed__ = true;
</script>
</head>
<body>
<div id="root"></div>
<script type="module">
import { mount } from "${RENDER_ORIGIN}/src/render/mount.tsx";
import * as page from ${moduleUrl};
mount(page, ${JSON.stringify(exportName)});
</script>
</body>
</html>
`;
};
