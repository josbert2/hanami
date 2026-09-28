import { LENS_API_PORT } from "~web/constants";

declare global {
  interface Window {
    __REACT_SCAN_LENS_API__?: string;
  }
}

// The Claude-backed endpoints live in the lens dev server, which runs on the host with the claude CLI, so every app talks to it.
export const buildLensApiUrl = (path: string) => {
  const configuredBase = window.__REACT_SCAN_LENS_API__?.replace(/\/+$/, "");
  const lensBase =
    configuredBase ?? `${window.location.protocol}//${window.location.hostname}:${LENS_API_PORT}`;
  return `${lensBase}${path}`;
};
