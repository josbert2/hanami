// Excalidraw reads where its fonts live when it loads: vite.config.ts serves them from the package at
// /excalidraw-assets, so the whiteboard works offline instead of pulling them from a CDN. Import before Excalidraw.
(window as Window & { EXCALIDRAW_ASSET_PATH?: string }).EXCALIDRAW_ASSET_PATH = "/excalidraw-assets/";
