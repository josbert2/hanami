# mobile-lab

Laboratorio para depurar sitios en teléfono. Levanta un Chromium headless con la emulación real del dispositivo (viewport, DPR, user agent, touch) y transmite la pantalla al navegador.

```sh
pnpm --filter @react-scan/mobile-lab dev   # http://localhost:4340
```

Requiere Node 24 (corre `server/index.ts` sin compilar) y un Chromium de Playwright en `~/.cache/ms-playwright`, o la ruta en `CHROMIUM_PATH`.

## Qué hace

- **Dispositivos**: iPhone, Android y tablets de los perfiles de Playwright, en vertical u horizontal.
- **Tocar**: click y arrastre se mandan como eventos touch; la rueda hace scroll y el teclado escribe en la página.
- **Inspeccionar**: toca un elemento para ver su selector y el componente de React dueño.
- **Revisar desborde**: marca en rojo lo que se sale del ancho de la pantalla, ignorando lo que está dentro de un contenedor con scroll.
- **Consola y red** del dispositivo, con filtro y "solo errores".
- **Red y CPU lentas**: 4G, 3G rápido, 3G lento, sin conexión; CPU 2×, 4×, 6×.
- **Captura** en PNG, guardada en `captures/`.
- **Anotar**: crea una anotación en Agentation (`localhost:4747`) con la captura, el dispositivo, el viewport y los últimos errores, dirigida a una sesión de Claude.

Es Chromium emulado: los bugs propios de Safari en iOS no aparecen acá.
