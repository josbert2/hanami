import { useState } from "react";

// The project's own favicon (Workspaces finds it in public/, app/, static/…); the Lens mark when it has none.
export const WorkspaceIcon = ({ workspaceId, size = "mark" }: { workspaceId: string | null; size?: "mark" | "small" }) => {
  const [failedId, setFailedId] = useState<string | null>(null);
  if (!workspaceId || failedId === workspaceId)
    return size === "mark" ? (
      <span className="mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    ) : (
      <span className="ws-dot" aria-hidden="true" />
    );
  return (
    <span className={size === "mark" ? "mark has-favicon" : "ws-favicon"} aria-hidden="true">
      <img src={`/api/workspaces/${workspaceId}/favicon`} alt="" onError={() => setFailedId(workspaceId)} onLoad={(event) => event.currentTarget.naturalWidth === 0 && setFailedId(workspaceId)} />
    </span>
  );
};
