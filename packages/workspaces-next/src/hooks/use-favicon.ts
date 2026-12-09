import { useEffect, useState } from "react";

// Each project's favicon is probed once per page; only the ones that load are drawn, so the letter never flickers.
const probes = new Map<string, Promise<string | null>>();
const probe = (url: string) => {
  let result = probes.get(url);
  if (!result) {
    result = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(url);
      image.onerror = () => resolve(null);
      image.src = url;
    });
    probes.set(url, result);
  }
  return result;
};

// A chat's own repo icon (sessionId given) wins over the workspace's; without one it falls back to the workspace's.
export const useFavicon = (workspaceId: string, sessionId?: string | null) => {
  const [favicon, setFavicon] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    const own = sessionId ? probe(`/api/workspaces/${workspaceId}/sessions/${sessionId}/favicon`) : Promise.resolve(null);
    void own.then((url) => url ?? probe(`/api/workspaces/${workspaceId}/favicon`)).then((url) => isCurrent && setFavicon(url));
    return () => {
      isCurrent = false;
    };
  }, [workspaceId, sessionId]);
  return favicon;
};

// Which of these workspaces have a favicon (a real project), from the same probes; empty until they answer.
export const useFaviconIds = (workspaceIds: string[]) => {
  const key = workspaceIds.join(",");
  const [withFavicon, setWithFavicon] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    let isCurrent = true;
    const ids = key ? key.split(",") : [];
    void Promise.all(ids.map((id) => probe(`/api/workspaces/${id}/favicon`).then((url) => (url ? id : null)))).then(
      (found) => isCurrent && setWithFavicon(new Set(found.filter((id): id is string => id !== null))),
    );
    return () => {
      isCurrent = false;
    };
  }, [key]);
  return withFavicon;
};
