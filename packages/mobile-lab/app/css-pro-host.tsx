import { useEffect, useRef } from "react";
import type { CssProModule, CssProPanelProps } from "../css-pro/types";

let cssProModule: Promise<CssProModule> | null = null;
// Built by server/build-css-pro.ts: Lens' own preact panel, mounted in a shadow root with Lens' styles.
const CSS_PRO_PANEL_URL = "/vendor/css-pro-panel.js";
export const loadCssPro = () => (cssProModule ??= import(/* @vite-ignore */ CSS_PRO_PANEL_URL) as Promise<CssProModule>);

export const CssProHost = (props: CssProPanelProps) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  // Stable callbacks that always reach the latest props, so the panel only re-renders when the snapshot changes.
  const callbacksRef = useRef<Omit<CssProPanelProps, "snapshot">>({
    onEdit: (...args) => propsRef.current.onEdit(...args),
    onPreview: (...args) => propsRef.current.onPreview(...args),
    onSetState: (...args) => propsRef.current.onSetState(...args),
    onSelectNode: (...args) => propsRef.current.onSelectNode(...args),
    onReset: () => propsRef.current.onReset(),
    onCopy: (...args) => propsRef.current.onCopy(...args),
  });

  useEffect(() => {
    let isMounted = true;
    loadCssPro().then((cssPro) => {
      if (isMounted && hostRef.current) cssPro.mountCssPro(hostRef.current, { ...callbacksRef.current, snapshot: props.snapshot });
    });
    return () => {
      isMounted = false;
    };
  }, [props.snapshot]);

  useEffect(() => {
    const host = hostRef.current;
    return () => {
      if (host) loadCssPro().then((cssPro) => cssPro.unmountCssPro(host));
    };
  }, []);

  return <div ref={hostRef} className="css-pro-host" />;
};
