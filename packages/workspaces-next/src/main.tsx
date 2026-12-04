// The app reads localStorage as soon as its modules load, so it starts after the prefs restored in index.html.
await window.lensPrefsReady;
// The Lens toolbar (mochi-lens: react-scan with Mochi and Agentation, github.com/josbert2/mochi-lens) on Workspaces
// itself. It has to start before React, and only on this machine (production build, hence the flag). Off by default:
// localStorage.setItem("lens-ws-toolbar", "on") in the console turns it back on.
if (["127.0.0.1", "localhost"].includes(window.location.hostname) && localStorage.getItem("lens-ws-toolbar") === "on") {
  await import("mochi-lens").then(({ scan }) => scan({ enabled: true, dangerouslyForceRunInProduction: true })).catch(() => {});
}
await import("./boot");
export {};
