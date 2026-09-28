# react-lens

Inspector visual para React, construido sobre `bippy` (el motor de react-scan) e inspirado en CSS Pro. Se monta como overlay en tu app mientras desarrollas.

## Qué hace

- **Inspeccionar** (`Alt+I`): al pasar el mouse muestra el box model (margin/border/padding/contenido) y el componente de React dueño del nodo. Un click lo fija en el panel. `↑` sube al padre mientras inspeccionas.
- **Trayectoria del drag**: mientras arrastras algo, dibuja el camino del elemento, su posición inicial (fantasma punteado) y el Δ recorrido. Si no hay nada fijado, detecta solo qué ancestro del puntero se está moviendo.
- **Renders en vivo**: destellos sobre cada componente que renderiza; el color va de violeta a rojo según cuántas veces se repite en un segundo.
- **HUD durante la interacción**: px/s, fps y renders al lado del cursor.
- **Resumen al soltar**: duración, renders, commits, fps mín/prom, frames >50 ms y los componentes que más renderizaron, con el motivo (props que cambiaron, state, padre, mount).
- **Mover** (`Alt+M`), al estilo CSS Pro: arrastra cualquier elemento. Si lo sueltas sobre un hermano en un contenedor flex/grid se reordena con `order`; si no, queda desplazado con `translate`. Nunca toca el DOM de React. `Ctrl+Z` deshace y "Copiar CSS" exporta los cambios.
- `Esc`: sale del modo actual y luego quita la selección.

## Uso en tu app

Importar **antes** que `react-dom`:

```ts
import "@react-scan/lens"; // o la ruta a packages/lens/src/index.ts
import { createRoot } from "react-dom/client";
```

## Playground

```sh
pnpm install --filter @react-scan/lens
pnpm --filter @react-scan/lens dev   # http://localhost:4330
```

Casos incluidos: lista ordenable con el estado en el padre (con y sin `memo`), dos cajas arrastrables (`useState` vs `useRef`), un slider que re-renderiza 24 muestras y una fila flex para el modo Mover.

## Integración con Agentation y Claude

Editor, mejora de requerimientos, vista previa, mockups y sesiones de Claude: ver [docs/lens-agentation.md](../../docs/lens-agentation.md).
