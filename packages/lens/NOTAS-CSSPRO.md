# CSS Pro: cómo funciona (referencia)

Investigado el 2026-09-24. Es la v4, lanzada en Product Hunt el 5-feb-2026. La fuente principal fue el bundle del demo, `csspro.com/demo-build/main.js`, más las docs en `docs.csspro.com`, la FAQ y el blog. Las capturas de las docs son de 2023.

## Hover
- Tooltip con dimensiones, fuente, atributos y el CSS aplicado. Texto: "Click to select element. Use arrow keys to navigate the DOM. SHIFT to turn on/off the scan."
- **Guidelines:** líneas rojas que prolongan los bordes del elemento hasta el borde de la ventana. Vienen activas por defecto.

## Click (modo "Select", el default)
- Aparecen la barra flotante, las guías y el panel movible. En Settings hay otros dos modos: "Copy code" y "Pin".
- **Barra flotante, en orden:**
  - Ask AI, y un separador.
  - Move element.
  - Copy: menú con código, selector, selector único y HTML.
  - Edit: deja solo el panel.
  - Export: CodePen o .html.
  - Remove: sin undo.
  - Cancel.
  - No tiene Duplicate.
- **"+":** son cuatro, uno por lado. Cada uno abre un buscador de elementos para insertar: Container, Stack, p, a, img, h1–h6, inputs, form, table, section, etc.
- **Subir al padre:** no hay burbuja. Se usa ▲/▼ o el HTML Navigator, un árbol del DOM que incluye shadow root.

## Move ("Click and hold… like Lego blocks")
- Mueve **de verdad en el DOM** (`insertBefore`/`appendChild`). No usa `order` ni posición libre.
- Destinos posibles: before, after, left, right, inside.
- **Durante el arrastre:**
  - el elemento queda al 50% de opacidad;
  - aparece un ghost con borde rojo punteado;
  - un indicador rojo de 4 px marca el punto de inserción; en modo "inside" se ve una caja roja;
  - el padre queda contorneado y los hermanos resaltados;
  - una etiqueta indica el destino, por ejemplo "→ in div.clase".
- Si los bordes se superponen, muestra un breadcrumb y el aviso "Move toward edge to change depth".
- Si sueltas a la izquierda o derecha de un bloque que no es fila, crea solo un wrapper flex (`.flex-wrapper-created-with-css-pro`). Lo borra cuando queda con un solo hijo.
- La inserción es instantánea: no hay FLIP.

## Panel de edición (4 pestañas)
- **Design**, con 10 secciones colapsables: General, Spacing, Typography, Background, Display (flex), Border, Positioning, Text shadow, Filters y Box shadow.
  - Los valores se cambian arrastrando con el mouse o con ▲▼. Shift suma ±10 y Alt ±0.1.
  - Convierte unidades.
  - Al fijar un elemento, colapsa las secciones sin uso.
- **Code:** autocompletado, checkboxes por declaración, media queries y pseudos.
- **HTML:** atributos e innerHTML. Se puede cambiar la imagen de un img arrastrando otra, que queda en base64.
- **Chat:** IA con diff aplicar/deshacer. Solo en el plan Pro MAX.
- Arriba del panel se elige qué media query o pseudo-estado se edita.

## Cambios y export
- Popup "CSS Changes" con contador y un diff por elemento.
- Acciones: Share link (Before/After), Export .css, Reset, Copy changes y **Copy prompt for LLM**.

## Atajos
| Tecla | Qué hace |
| --- | --- |
| ⇧⌘S / Ctrl+Shift+S | Activar |
| ⇧⌘X | Grid de contornos |
| ▲▼ | Recorrer el DOM |
| Shift | Pausar |
| Espacio | Fijar |
| Esc | Cerrar |
| Alt+Shift+F | Regla |

## Otras herramientas
- 2.000 fuentes con vista previa.
- Editor de fondos por capas, con más de 300 presets.
- Cuentagotas con lupa, regla, assets, paleta, identificador de fuentes y grid.
- Forzar :hover.
- Keyframes en su propia UI y respeta `prefers-reduced-motion`.

## Precios
- **Pro:** $10/mes anual, sin IA.
- **Pro MAX:** $15/mes anual, 100 pedidos de IA al mes.
- **Lifetime Pro MAX:** $900.

## Qué nos falta, de más a menos central
1. Panel Design con propiedades editables arrastrando.
2. Registro de cambios con export: diff, copiar CSS y prompt para LLM.
3. Move con destinos inside, cambio de padre y wrapper flex, más etiqueta de destino e indicador de inserción.
4. "+" en los 4 lados, con catálogo de elementos.
5. Pestañas Code y HTML.
6. Chat de IA.
7. ▲▼ para recorrer el DOM, HTML Navigator, Shift para pausar y Espacio para fijar.
8. Selector de media query y pseudo-estado.
9. Menú Copy y export a CodePen o .html.
10. Herramientas: cuentagotas, regla y demás.

**Lo que tenemos y ellos no:** animación FLIP al soltar, y el render tracking de react-scan (qué componente re-renderiza al mover).
