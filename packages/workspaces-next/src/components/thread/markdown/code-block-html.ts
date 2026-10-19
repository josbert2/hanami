import { codeTokensHtml } from "../utils/code-tokens-html";
import { escapeHtml } from "../utils/escape-html";
import { highlightCode } from "../utils/highlight-code";
import { unescapeHtml } from "../utils/unescape-html";
import { COPY_ICON_HTML } from "./copy-icon";

export const codeBlockHtml = (escapedCode: string, language: string) => {
  const raw = unescapeHtml(escapedCode);
  const code = raw
    .split("\n")
    // A line that is only a URL stays plain: the highlighter would read its "//" as a comment.
    .map((codeLine) => (/^\s*https?:\/\/\S+\s*$/.test(codeLine) ? escapeHtml(codeLine) : codeTokensHtml(highlightCode(codeLine))))
    .join("\n");
  return `<div class="code-block"><div class="code-head"><span class="code-lang">${escapeHtml(language || "código")}</span><button type="button" class="code-copy" data-copy-code>${COPY_ICON_HTML}<span>Copiar</span></button></div><pre><code>${code}</code></pre></div>`;
};
