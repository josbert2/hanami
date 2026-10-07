// A standalone snippet: the runtime, the shader if it was imported, and the values you changed.
export const buildExport = (runtime: string, id: string, importedSpec: PremiumShaderSpec | null, changes: Record<string, number[]>, speed: number) => {
  const lines = [
    `<canvas id="fondo" style="width:100%;height:100%;display:block"></canvas>`,
    `<script>`,
    runtime.trim(),
    importedSpec ? `MochiPremium.register(${JSON.stringify(id)}, ${JSON.stringify(importedSpec)});` : "",
    `const fondo = MochiPremium.mount(document.getElementById("fondo"), ${JSON.stringify(id)});`,
    ...Object.entries(changes).map(([name, value]) => `fondo.set(${JSON.stringify(name)}, ${JSON.stringify(value)});`),
    speed === 1 ? "" : `fondo.setSpeed(${speed});`,
    `</script>`,
  ];
  return lines.filter(Boolean).join("\n");
};
