// Arranca la barra de mochi-lens (lens-toolbar.js, cargado justo antes en el mundo de la página) también en sitios en
// producción, como hace Workspaces consigo mismo.
window.reactScan?.({ enabled: true, dangerouslyForceRunInProduction: true });
