const HOME_SEGMENTS = 3;

// A chip's path as the workspace sees it, or null when it lives outside the workspace.
export const relativeToWorkspace = (path: string, workspacePath: string) => {
  const home = workspacePath.startsWith("/home/")
    ? workspacePath.split("/").slice(0, HOME_SEGMENTS).join("/")
    : "~";
  const clean = path.replace(/^file:\/\//, "").replace(/^~(?=\/)/, home);
  if (clean.startsWith(`${workspacePath}/`)) return clean.slice(workspacePath.length + 1);
  if (!clean.startsWith("/")) return clean.replace(/^\.\//, "");
  return null;
};
