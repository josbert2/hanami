// The app reads localStorage as soon as its modules load, so it starts after the prefs restored in index.html.
await window.lensPrefsReady;
await import("./boot");
export {};
