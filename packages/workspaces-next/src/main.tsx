// The app reads localStorage as soon as its modules load, so it starts after the prefs restored in index.html.
await window.lensPrefsReady;
// The Lens toolbar (react-scan-lens with Mochi and Agentation) on Workspaces itself, from the clone in
// ~/root/personal/react-scan-lens (linked as react-scan-lens, so a git pull there plus a rebuild here brings it in).
// It has to start before React, and only on this machine (production build, hence the flag).
if (["127.0.0.1", "localhost"].includes(window.location.hostname)) {
  await import("react-scan-lens").then(({ scan }) => scan({ enabled: true, dangerouslyForceRunInProduction: true })).catch(() => {});
}
await import("./boot");
export {};
