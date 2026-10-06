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

export const useFavicon = (workspaceId: string) => {
  const [favicon, setFavicon] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    void probe(`/api/workspaces/${workspaceId}/favicon`).then((url) => isCurrent && setFavicon(url));
    return () => {
      isCurrent = false;
    };
  }, [workspaceId]);
  return favicon;
};
