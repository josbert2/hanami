// git status --porcelain gives "dir/file", "dir/" for a new folder and "old -> new" for a rename.
export const shortPath = (porcelainPath: string) => {
  const path = porcelainPath.split(" -> ").at(-1) ?? porcelainPath;
  const name = path.split("/").filter(Boolean).at(-1) ?? path;
  return path.endsWith("/") ? `${name}/` : name;
};
