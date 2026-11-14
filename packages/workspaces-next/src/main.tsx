// The app reads localStorage as soon as its modules load, so it starts after the prefs restored in index.html.
await window.lensPrefsReady;
// The Lens toolbar (react-scan-lens with Mochi and Agentation, packages/scan of this repo) on Workspaces itself, the
// same way wasin loads it, to point at what to change here. It has to start before React, and only on this machine
// (this UI is a production build, hence the flag).
if (["127.0.0.1", "localhost"].includes(window.location.hostname)) {
  await import("../../scan/dist/index.mjs").then(({ scan }) => scan({ enabled: true, dangerouslyForceRunInProduction: true })).catch(() => {});
}
await import("./boot");
export {};
