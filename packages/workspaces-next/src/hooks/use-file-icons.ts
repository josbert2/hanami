import { useQuery } from "@tanstack/react-query";

// Material Icon Theme (VS Code, MIT): the SVGs and its name/extension map live in public/file-icons, so they load on
// demand instead of going into the bundle. Refresh with scripts/sync-file-icons.sh.
const ICONS_BASE = "/file-icons";

interface FileIconMap {
  file: string;
  folder: string;
  folderOpen: string;
  ext: Record<string, string>;
  names: Record<string, string>;
  folders: Record<string, [string, string]>;
}

const iconUrl = (name: string) => `${ICONS_BASE}/${name}.svg`;

// File: its exact name first (package.json, README.md, .env), then the longest extension it has (test.ts before ts).
const fileIcon = (map: FileIconMap, path: string) => {
  const name = (path.split("/").pop() ?? path).toLowerCase();
  const byName = map.names[name];
  if (byName) return iconUrl(byName);
  const parts = name.split(".");
  for (let start = 1; start < parts.length; start += 1) {
    const icon = map.ext[parts.slice(start).join(".")];
    if (icon) return iconUrl(icon);
  }
  return iconUrl(map.file);
};

// Folder: its own icon (src, api, components, tests, .claude…) when it has one, open or closed.
const folderIcon = (map: FileIconMap, path: string, isOpen: boolean) => {
  const name = (path.split("/").pop() ?? path).toLowerCase();
  const own = map.folders[name];
  if (own) return iconUrl(isOpen ? own[1] : own[0]);
  return iconUrl(isOpen ? map.folderOpen : map.folder);
};

export const useFileIcons = () => {
  const { data } = useQuery({
    queryKey: ["file-icons"],
    queryFn: async ({ signal }) => {
      const response = await fetch(`${ICONS_BASE}/map.json`, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as FileIconMap;
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
    retry: 1,
  });
  return {
    fileIcon: (path: string) => (data ? fileIcon(data, path) : null),
    folderIcon: (path: string, isOpen: boolean) => (data ? folderIcon(data, path, isOpen) : null),
  };
};
