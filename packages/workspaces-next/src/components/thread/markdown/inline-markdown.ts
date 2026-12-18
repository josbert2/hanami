import { COPY_ICON_HTML } from "./copy-icon";
import { fileChipHtml } from "./file-chip-html";

// A local file Claude points to becomes a button that opens it through Workspaces (/api/local/…): a web page can't follow file:// links.
const LOCAL_FILE_LINK = /\[[^\]]+\]\((?:file:\/\/)?(\/home\/[^\s<`"']+?\.(?:html?|png|jpe?g|gif|webp|svg|pdf|mp4|webm))\)|(?:<code>)?(?:file:\/\/)?(\/home\/[^\s<`"']+?\.(?:html?|png|jpe?g|gif|webp|svg|pdf|mp4|webm))(?:<\/code>)?(?=[\s<.,;:!?)]|$)/g;
const FILE_EXTENSIONS = "tsx?|jsx?|mjs|cjs|css|scss|sass|less|php|py|rb|go|rs|java|kt|swift|vue|svelte|astro|json|mdx?|ya?ml|toml|sql|sh|env|twig|html?|xml|prisma|graphql|lock";
const FILE_PATH = new RegExp(`^(?:~|\\.{1,2})?\\/?[\\w@.$[\\]()+-]+(?:\\/[\\w@.$[\\]()+-]+)*\\.(?:${FILE_EXTENSIONS})$`);
const HOME_FILE_PATH = new RegExp(`(^|[\\s(]|<br>)(\\/home\\/[^\\s<\`"']+\\.(?:${FILE_EXTENSIONS}))(?=[\\s<.,;:!?)]|$)`, "g");

const localFileLabel = (path: string) => {
  if (/\.html?$/.test(path)) return /mockup/i.test(path) ? "Abrir mockup" : "Abrir página";
  return /\.(png|jpe?g|gif|webp|svg)$/.test(path) ? "Ver imagen" : "Abrir archivo";
};

const imagePreview = (src: string) => `<span class="message-image-preview"><button type="button" class="message-image-open" data-feature-zoom="${src}" aria-label="Ampliar imagen"><img src="${src}" alt="Imagen generada" loading="lazy"></button></span>`;

const localFileButton = (_match: string, markdownPath: string | undefined, barePath: string | undefined) => {
  const path = markdownPath ?? barePath ?? "";
  const name = path.split("/").pop();
  const href = `/api/local${path.split("/").map(encodeURIComponent).join("/")}`;
  const link = `<span class="local-file-wrap"><a class="local-file" href="${href}" target="_blank" rel="noreferrer" data-tip="${path}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"></path></svg><b>${localFileLabel(path)}</b><span>${name}</span></a><button type="button" class="local-file-copy" data-copy-url="${path}" aria-label="Copiar ruta" title="Copiar ruta">${COPY_ICON_HTML}</button></span>`;
  return /\.(?:png|jpe?g|gif|webp|svg)$/i.test(path) ? `${link}${imagePreview(href)}` : link;
};

const inlineCode = (_match: string, inner: string) => {
  const trimmed = inner.trim();
  if (/^https?:\/\/\S+$/.test(trimmed)) return `<a href="${trimmed}" target="_blank" rel="noreferrer">${trimmed}</a>`;
  if (inner.includes("/") && FILE_PATH.test(trimmed)) return fileChipHtml(trimmed);
  // a command or a value: the copy button shows on hover, like the links' (thread-messages copies data-copy-url)
  return `<span class="code-pill-wrap"><code>${inner}</code><button type="button" class="url-pill-copy code-pill-copy" data-copy-url="${inner.replaceAll('"', "&quot;")}" aria-label="Copiar" title="Copiar">${COPY_ICON_HTML}</button></span>`;
};

// Works on text that is already HTML-escaped.
export const inlineMarkdown = (text: string) =>
  text
    .replace(LOCAL_FILE_LINK, localFileButton)
    .replace(HOME_FILE_PATH, (_match, before: string, path: string) => `${before}${fileChipHtml(path)}`)
    .replace(/`([^`]+)`/g, inlineCode)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_match, label: string, url: string) => {
      const link = `<a href="${url}" target="_blank" rel="noreferrer">${label}</a>`;
      return /\.(?:png|jpe?g|gif|webp)(?:\?[^#]*)?(?:#.*)?$/i.test(url) ? `${link}${imagePreview(url)}` : link;
    })
    // A URL alone on its line comes after the <br> that joined the lines: that counts as a boundary too.
    .replace(/(^|[\s(]|<br>)(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, '$1<a href="$2" target="_blank" rel="noreferrer">$2</a>');
