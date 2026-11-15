// The app reads localStorage as soon as its modules load, so it starts after the prefs restored in index.html.
await window.lensPrefsReady;
// The Lens toolbar (mochi-lens: react-scan with Mochi and Agentation, github.com/josbert2/mochi-lens) on Workspaces
// itself, pinned to a release tag in package.json. It has to start before React, and only on this machine
// (production build, hence the flag).
if (["127.0.0.1", "localhost"].includes(window.location.hostname)) {
  await import("mochi-lens").then(({ scan }) => scan({ enabled: true, dangerouslyForceRunInProduction: true })).catch(() => {});
}
await import("./boot");
export {};
