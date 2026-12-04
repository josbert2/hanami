// Runs before the page's own scripts in every window of the app. Workspaces (localhost:5180, or 4370 on Windows) gets window.workspacesDesktop,
// the bridge Workspaces Next looks for (workspaces-next/src/types/desktop-bridge.d.ts) and the same one the Linux app
// exposes from its preload: with it, the UI draws its own minimize / maximize / close and the window has no native
// frame. The capture editor (ui/editor) gets window.captureEditor, like the Linux app's editor-preload.cjs, and the
// capture cards (ui/quick) window.quickCaptures.
(() => {
  const isWorkspaces = location.hostname === "localhost" && (location.port === "5180" || location.port === "4370");
  const isEditor = location.hostname === "tauri.localhost" && location.pathname.startsWith("/editor/");
  const isQuick = location.hostname === "tauri.localhost" && location.pathname.startsWith("/quick/");
  if (!isWorkspaces && !isEditor && !isQuick) return;
  const invoke = (command, args) => window.__TAURI_INTERNALS__.invoke(command, args);

  if (isWorkspaces) {
    window.workspacesDesktop = {
      platform: "win32",
      minimize: () => void invoke("window_minimize"),
      toggleMaximize: () => void invoke("window_toggle_maximize"),
      close: () => void invoke("window_close"),
      quit: () => void invoke("window_quit"),
      show: () => void invoke("window_show"),
      setAttention: (attention) => void invoke("window_attention", { attention }),
      getState: () => invoke("window_get_state"),
      // Where the backend runs: { mode: "windows" | "wsl", windowsAvailable, wslAvailable }; setting it restarts the app.
      getBackendMode: () => invoke("backend_mode_get"),
      setBackendMode: (mode) => invoke("backend_mode_set", { mode }),
      onState: (listener) => {
        let unlisten;
        let isOff = false;
        void window.__TAURI__.event.listen("window-state", (event) => listener(event.payload)).then((off) => {
          if (isOff) off();
          else unlisten = off;
        });
        return () => {
          isOff = true;
          unlisten?.();
        };
      },
    };

    // Links out of Workspaces (a local server, docs) open in the default browser, with or without Ctrl: WebView2
    // doesn't always ask for a new window on a Ctrl+click, so it would do nothing.
    document.addEventListener(
      "click",
      (event) => {
        if (event.button !== 0 || !(event.target instanceof Element)) return;
        const link = event.target.closest("a[href]");
        if (!link || link.hasAttribute("download")) return;
        const url = new URL(link.href, location.href);
        if (!/^https?:$/.test(url.protocol) || url.origin === location.origin) return;
        event.preventDefault();
        event.stopPropagation();
        void invoke("open_external", { url: url.href });
      },
      true,
    );
  }

  if (isEditor) {
    window.captureEditor = {
      image: () => invoke("capture_image"),
      copy: (dataUrl) => invoke("capture_copy", { dataUrl: String(dataUrl) }),
      save: (dataUrl) => invoke("capture_save", { dataUrl: String(dataUrl) }),
      close: () => void invoke("capture_close"),
    };
  }

  // The capture cards (ui/quick) get window.quickCaptures, like the Linux app's quick-preload.cjs: new captures are
  // taken from the app on load and every time it says "quick-wake".
  if (isQuick) {
    window.quickCaptures = {
      onAdd: (listener) => {
        const take = () => void invoke("quick_take").then((captures) => captures.forEach(listener));
        void window.__TAURI__.event.listen("quick-wake", take);
        take();
      },
      layout: (height) => void invoke("quick_layout", { height: Number(height) }),
      copy: (id) => invoke("quick_copy", { id: String(id) }),
      save: (id) => invoke("quick_save", { id: String(id) }),
      edit: (id) => void invoke("quick_edit", { id: String(id) }),
      dismiss: (id) => void invoke("quick_dismiss", { id: String(id) }),
    };
  }

  // WebView2 ignores CSS app-region, so the drag regions the page marks (Workspaces' styles/desktop.css, the editor's
  // bar) are dragged from here: the nearest ancestor with app-region decides, and a double click maximizes like a
  // native title bar.
  const regionOf = (element) => {
    for (let node = element; node instanceof Element; node = node.parentElement) {
      const style = getComputedStyle(node);
      const region = style.getPropertyValue("app-region") || style.getPropertyValue("-webkit-app-region");
      if (region === "drag" || region === "no-drag") return region;
    }
    return null;
  };

  document.addEventListener("mousedown", (event) => {
    if (event.button !== 0 || regionOf(event.target) !== "drag") return;
    event.preventDefault();
    void invoke(event.detail === 2 ? "window_toggle_maximize" : "window_start_dragging");
  });
})();
