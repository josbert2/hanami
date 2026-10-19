import { SOURCE_URL_CHARS, URL_PILL_PATH_CHARS } from "../thread-constants";
import { escapeHtml } from "../utils/escape-html";
import { COPY_ICON_HTML } from "./copy-icon";
import { hostOf, siteName } from "./site-name";

const LOCAL_HOST = /^(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\]|10(\.\d+){3}|192\.168(\.\d+){2}|[\w-]+\.(test|local|localhost))$/i;

// Served by Workspaces, which asks the site itself and caches it: no icon service learns what Claude cites.
const faviconUrl = (host: string) => `/api/favicon?host=${encodeURIComponent(host)}`;
const sourceIcon = (host: string) => `<span class="source-icon" aria-hidden="true">${escapeHtml(siteName(host)[0] ?? "?")}<img src="${faviconUrl(host)}" alt="" loading="lazy" onerror="this.remove()"></span>`;

const urlPill = (href: string) => {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const isLocal = LOCAL_HOST.test(url.hostname);
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length > 1 && /^(index|mockup)\.html?$/i.test(segments.at(-1) ?? "")) segments.pop();
  // Local: the file is what tells two links apart, the port only which server ("pedidos.html :8000"). Elsewhere: the
  // site, then the end of the path.
  const fileName = segments.at(-1);
  const name = isLocal ? (fileName ?? url.host) : siteName(url.hostname);
  const remoteTail = segments.length > 2 ? `…/${fileName}` : segments.length ? `/${segments.join("/")}` : "";
  const localTail = fileName ? (url.port ? `:${url.port}` : url.hostname) : "";
  const path = (isLocal ? localTail : `${remoteTail}${segments.length > 2 ? "" : url.search}`).slice(0, URL_PILL_PATH_CHARS);
  const icon = isLocal ? '<span class="url-pill-dot" aria-hidden="true"></span>' : sourceIcon(url.hostname);
  // The copy button sits next to the link (a button can't live inside an <a>) and shows on hover; thread-messages copies it.
  const pill = `<a class="url-pill${isLocal ? " is-local" : ""}" href="${escapeHtml(href)}" target="_blank" rel="noreferrer" title="${escapeHtml(href)}">${icon}<b>${escapeHtml(name)}</b>${path ? `<span>${escapeHtml(path)}</span>` : ""}</a>`;
  return `<span class="url-pill-wrap">${pill}<button type="button" class="url-pill-copy" data-copy-url="${escapeHtml(href)}" aria-label="Copiar el link" title="Copiar el link">${COPY_ICON_HTML}</button></span>`;
};

const isBareLink = (anchor: HTMLAnchorElement) => {
  const text = (anchor.textContent ?? "").trim();
  const host = hostOf(anchor.href);
  return /^https?:\/\//.test(text) || text === host || text === host.replace(/^www\./, "");
};

const isBareAnchor = (node: ChildNode): node is HTMLAnchorElement => node instanceof HTMLAnchorElement && node.matches("a[href^='http']") && isBareLink(node);

const sourceChipHtml = (urls: string[]) => {
  const first = hostOf(urls[0] ?? "");
  const names = urls.map((url) => siteName(hostOf(url))).join(", ");
  const list = urls
    .map((url) => `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer" role="menuitem">${sourceIcon(hostOf(url))}<span><b>${escapeHtml(siteName(hostOf(url)))}</b><small>${escapeHtml(url.replace(/^https?:\/\//, "").slice(0, SOURCE_URL_CHARS))}</small></span></a>`)
    .join("");
  return `<button type="button" class="source-chip-button" data-source-chip aria-haspopup="true" aria-expanded="false" aria-label="${urls.length} fuente${urls.length === 1 ? "" : "s"}: ${escapeHtml(names)}">${sourceIcon(first)}<span class="source-name">${escapeHtml(siteName(first))}</span>${urls.length > 1 ? `<span class="source-more">+${urls.length - 1}</span>` : ""}</button>
      <span class="source-list" role="menu">${list}</span>`;
};

// Sources as chips: a link that is just a URL becomes a pill with the site's favicon, links in a row merge into one
// chip ("GitHub +1") that opens the list, and descriptive links keep their text with the favicon in front.
export const chipifySources = (html: string) => {
  if (!html.includes("<a ")) return html;
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const anchor of template.content.querySelectorAll<HTMLAnchorElement>("a[href^='http']:not(.source-link)")) {
    if (!anchor.parentNode || anchor.closest(".source-chip")) continue;
    if (!isBareLink(anchor)) {
      anchor.classList.add("source-link");
      anchor.insertAdjacentHTML("afterbegin", sourceIcon(hostOf(anchor.href)));
      continue;
    }
    const linkRun: HTMLAnchorElement[] = [anchor];
    let next = anchor.nextSibling;
    while (next) {
      if (next.nodeType === Node.TEXT_NODE && /^[\s,·|]*$/.test(next.textContent ?? "")) {
        next = next.nextSibling;
        continue;
      }
      if (isBareAnchor(next)) {
        linkRun.push(next);
        next = next.nextSibling;
        continue;
      }
      break;
    }
    if (linkRun.length === 1) {
      const pill = urlPill(anchor.getAttribute("href") ?? anchor.href);
      if (pill) {
        anchor.insertAdjacentHTML("beforebegin", pill);
        anchor.remove();
        continue;
      }
    }
    const chip = document.createElement("span");
    chip.className = "source-chip";
    chip.innerHTML = sourceChipHtml(linkRun.map((link) => link.href));
    for (let index = 1; index < linkRun.length; index++) {
      const link = linkRun[index];
      const previousLink = linkRun[index - 1];
      while (link?.previousSibling && link.previousSibling !== previousLink) link.previousSibling.remove();
    }
    anchor.replaceWith(chip);
    for (const link of linkRun.slice(1)) link.remove();
  }
  return template.innerHTML;
};
