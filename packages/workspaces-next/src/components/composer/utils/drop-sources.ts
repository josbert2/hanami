import type { DroppedFiles } from "../composer-types";

const asOrigin = (link: string) => (link.startsWith("file://") ? decodeURIComponent(new URL(link).pathname) : link);

export const hasDraggedFiles = (event: { dataTransfer: DataTransfer | null }) =>
  ["Files", "text/uri-list"].some((type) => [...(event.dataTransfer?.types ?? [])].includes(type));

// Where each dropped file came from (file:// path or the page URL), matched by name; a lone file with a lone link pairs up.
export const dropSources = (transfer: DataTransfer): DroppedFiles => {
  const links = (transfer.getData("text/uri-list") || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  const files = [...transfer.files];
  const sources = new Map<File, string>();
  for (const file of files) {
    const byName = links.find((link) => decodeURIComponent(link.split(/[?#]/)[0] ?? "").split("/").pop() === file.name);
    const link = byName ?? (files.length === 1 && links.length === 1 ? links[0] : undefined);
    if (link) sources.set(file, asOrigin(link));
  }
  return { files, sources, links: links.map(asOrigin) };
};
