import { codeTokensHtml } from "../utils/code-tokens-html";
import { escapeHtml } from "../utils/escape-html";
import { highlightCode } from "../utils/highlight-code";
import { unescapeHtml } from "../utils/unescape-html";
import { COPY_ICON_HTML } from "./copy-icon";

const DIAGRAM_ICON_HTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><rect x="3" y="3" width="7" height="6" rx="1.5"></rect><rect x="14" y="15" width="7" height="6" rx="1.5"></rect><path d="M6.5 9v4a2 2 0 0 0 2 2h5.5"></path></svg>';
const EXPAND_ICON_HTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"></path></svg>';

// A ```mermaid block is drawn as a diagram (mermaid-diagrams.tsx fills .mermaid-diagram once the message is final),
// with a Diagrama/Código switch, copy and expand (mockup manual-20261115-1600-mermaid-ramas 1).
const mermaidCardHtml = (raw: string) =>
  `<div class="mermaid-card" data-view="diagram"><div class="mermaid-head"><span class="mermaid-kind">${DIAGRAM_ICON_HTML}Diagrama</span><span class="mermaid-seg"><button type="button" class="is-on" data-mermaid-show="diagram">Diagrama</button><button type="button" data-mermaid-show="code">Código</button></span><button type="button" class="mermaid-icon" data-copy-code data-tip="Copiar código">${COPY_ICON_HTML}<span hidden>Copiar</span></button><button type="button" class="mermaid-icon" data-mermaid-zoom data-tip="Ampliar">${EXPAND_ICON_HTML}</button></div><div class="mermaid-diagram"></div><pre><code>${escapeHtml(raw)}</code></pre></div>`;

export const codeBlockHtml = (escapedCode: string, language: string) => {
  const raw = unescapeHtml(escapedCode);
  if (language === "mermaid") return mermaidCardHtml(raw);
  const code = raw
    .split("\n")
    // A line that is only a URL stays plain: the highlighter would read its "//" as a comment.
    .map((codeLine) => (/^\s*https?:\/\/\S+\s*$/.test(codeLine) ? escapeHtml(codeLine) : codeTokensHtml(highlightCode(codeLine))))
    .join("\n");
  return `<div class="code-block"><div class="code-head"><span class="code-lang">${escapeHtml(language || "código")}</span><button type="button" class="code-copy" data-copy-code>${COPY_ICON_HTML}<span>Copiar</span></button></div><pre><code>${code}</code></pre></div>`;
};
