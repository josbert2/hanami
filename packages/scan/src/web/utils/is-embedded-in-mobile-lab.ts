declare global {
  interface Window {
    __REACT_SCAN_MOBILE_LAB__?: boolean;
  }
}

// Inside the mobile-lab phone the lens is driven from the lab's side panel, so its own floating UI stays out of the screen.
export const isEmbeddedInMobileLab = () => typeof window !== "undefined" && Boolean(window.__REACT_SCAN_MOBILE_LAB__);
