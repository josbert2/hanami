# Lens · Modo móvil en la misma pestaña

Ver la página que estás desarrollando como en un teléfono, sin salir de la pestaña ni abrir el mobile-lab, con la regla
en píxeles y lo que se sale del ancho marcado en rojo. Es la variante 3 («Escenario con reglas») del mockup
`manual-20261020-lens-modo-movil-variantes`.

## Cómo se activa

1. La página tiene que cargar el toolbar de Lens (react-scan-lens). En Wasin ya lo hace (`relay/frontend`, copia en
   `frontend/vendor/react-scan-lens`).
2. En la isla negra de arriba, toca el ícono del **teléfono**.
   - La pestaña pasa a modo móvil: la página se vuelve a cargar dentro de un teléfono centrado.
   - **Escritorio** (o `Esc`) vuelve a la vista normal.
   - **Mayús + clic** en el mismo ícono abre la página en el mobile-lab como antes (`localhost:4340`).
3. Si cambiaste el código del toolbar, hay que compilarlo y copiarlo a relay:
   ```sh
   cd packages/scan
   pnpm build:css                     # Tailwind; sin esto las clases nuevas no existen
   NODE_ENV=development npx tsup      # queda en watch: córtalo con Ctrl+C cuando diga «Build success»
   cd ../.. && tools/sync-to-relay.sh
   ```
   Después recarga Wasin con `Ctrl+Shift+R`.

## Qué tiene

- **Pestañas de dispositivo:** iPhone 15 (390 px), Pixel 8 (412), Galaxy S24 (360), iPad mini (744) y **Girar**. El
  teléfono se escala para caber en la ventana, nunca más grande que 1:1.
- **Regla en píxeles** sobre el teléfono: marcas cada 10 px y números cada 100. Si algo se sale del ancho, la regla
  muestra en rojo cuántos píxeles sobra (`+38`).
- **Desborde** (panel izquierdo): cada elemento que pasa del ancho, contado por su causa (el que se sale mientras su
  padre no), marcado en rojo dentro del teléfono y listado con su selector, el componente de React dueño y `+N px`.
  - Lo que vive dentro de un contenedor con scroll horizontal no cuenta, ni las capas decorativas
    (`pointer-events: none` o `aria-hidden`).
  - Se vuelve a medir cada 1,5 s, así que sigue a la página mientras cargas, haces scroll o la cambias.
  - Tocar un ítem baja el teléfono hasta ese elemento.
  - **Anotar a Claude** manda una anotación a Agentation con la lista, el dispositivo y el ancho, para que una sesión
    lo arregle.
- **Herramientas** (panel derecho):
  - **Inspeccionar:** pasa el mouse por el teléfono y toca un elemento: muestra su selector, componente y tamaño, con
    **Anotar este elemento**.
  - **Consola:** errores y avisos de la página del teléfono (`console.error`, `console.warn`, errores sin capturar y
    promesas rechazadas), con el contador en rojo si hay errores.
  - **Recargar** la página del teléfono y **Escritorio** para salir.

## Límites

- Es tu mismo Chrome con otro ancho: no emula el user agent, el DPR real ni los bugs de Safari en iOS.
- No hay red ni CPU lentas, ni captura dentro del teléfono: desde la página no se pueden simular. Para eso sigue el
  mobile-lab (Mayús + clic en el teléfono).
- La página se carga dos veces (la de fondo y la del teléfono). En el teléfono no aparece el toolbar de Lens, porque
  React Scan no corre dentro de iframes (`allowInIframe: false`).
- Funciona con páginas del mismo origen, que son las de desarrollo local.

## Dónde está el código

- `packages/scan/src/web/views/toolbar/mobile-stage.tsx`: el escenario completo (dispositivos, regla, medición de
  desborde, consola, inspección y anotación). Se monta por portal en el shadow root del toolbar, como la isla.
- `packages/scan/src/web/views/toolbar/companion-island.tsx`: el ícono del teléfono abre y cierra el escenario.
- `packages/scan/src/web/views/index.tsx`: monta `<MobileStage />` antes de la isla.

## Relacionado: el switch de resaltado por workspace

En la barra de arriba de Workspaces, junto al ojo de Lens, hay un switch por workspace que prende o apaga «Resaltar
re-renders» en las páginas de ese workspace (el mismo toggle de la isla). Se guarda en el workspace (`lensScan`), el
server lo manda en `/api/lens/state` y la página lo aplica solo cuando lo cambias en Workspaces: si lo cambias en la
página, se respeta hasta el próximo cambio desde Workspaces.
