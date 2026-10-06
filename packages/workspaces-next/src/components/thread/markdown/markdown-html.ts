import { chipifySources } from "./chipify-sources";
import { renderMarkdown } from "./render-markdown";

export const markdownHtml = (source: string) => chipifySources(renderMarkdown(source));
