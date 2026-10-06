export const folderOf = (relativePath: string) =>
  relativePath.includes("/") ? relativePath.slice(0, relativePath.lastIndexOf("/")) : "";
