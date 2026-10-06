import type { CodeToken } from "../thread-types";
import { escapeHtml } from "./escape-html";

export const codeTokensHtml = (tokens: CodeToken[]) => tokens.map((token) => (token.kind ? `<span class="tok-${token.kind}">${escapeHtml(token.text)}</span>` : escapeHtml(token.text))).join("");
