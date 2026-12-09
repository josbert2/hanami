---
description: Arma un mockup con mi estilo de diseño (tokens, reglas y skills) y lo deja en el historial de mockups de react-scan
argument-hint: [id de anotación] o [qué mockup quieres]
---

Arma un mockup siguiendo mi forma de diseñar. Pedido: $ARGUMENTS

## 1. Reúne el contexto

- **Si viene de una anotación de react-scan** (hay un id de anotación en el pedido o en el contexto que inyectó el hook):
  - Archivos en `~/.cache/agentation/mockups/<id>/`: `componente.html` (HTML real con el CSS de la página) y `captura.*`. Abre la captura con Read antes de diseñar.
  - Del contexto de la anotación usa el pedido, el modo, los tokens de diseño de la página, el contexto de react-scan y la referencia de Mobbin.
- **Si es un pedido suelto** (sin anotación): usa el id `manual-<fecha y hora, por ejemplo 20260928-0130>` y trabaja con lo que te dije y con el código del repo actual.

## 2. Mira primero lo que ya hay

No arranques de cero: antes de diseñar, busca los mockups que ya se hicieron de esto.

1. Con `mcp__mockups__buscar_mockups`, filtra por `proyecto` (el workspace actual, por el nombre de su carpeta) y busca con 2 o 3 palabras clave del pedido (`texto`). Si el resultado sale vacío, prueba con la `categoria` o con otras palabras. Si tampoco hay nada en el proyecto, repite sin `proyecto`: un mockup de otro workspace también sirve de punto de partida.
2. Si aparecen candidatos, mira los 2 o 3 más parecidos con `mcp__mockups__ver_mockup` (`captura: true`) y elige el mejor: el más cercano al pedido y, entre parecidos, el más reciente.
3. Si hay uno que sirve, **parte de él y mejóralo**, no lo rehagas:
   - Lee su código con `mcp__mockups__leer_html` (un mockup en React devuelve su `mockup.tsx`; uno viejo en HTML, pásalo a React) y conserva lo que ya funciona (estructura, tokens, textos reales, tipografía).
   - Cambia solo lo que el pedido pide y corrige lo que esté flojo según mis reglas del paso 3.
   - En modo **variantes**, una de las tres puede ser la base mejorada; las otras dos exploran direcciones nuevas.
   - Guárdalo como mockup nuevo con su propio id: no sobrescribas el original. En el registro, menciona la base (`--resumen` o `--pedido` con «parte de <id>»).
4. Si no hay nada parecido, sigue de cero y menciónalo al final («No había mockups previos de esto»).
5. Busca también las piezas con `mcp__mockups__buscar_componentes` (`proyecto` = el workspace actual, `texto` = la pieza: «tarjeta», «etiqueta de estado», «barra lateral»…). Las que existan se **importan** desde el catálogo (`import { TarjetaSesion } from "@catalogo/<workspace>/TarjetaSesion"`), no se copian. Si una necesita algo más, mejórala en su archivo del catálogo sin romper a los mockups que ya la usan (`usadoEn`): props nuevas con valor por defecto, nunca cambiar las que ya tiene.

## 3. Aplica mi estilo

1. Lee `~/.config/agentation/mockup-prompt.md` con Read. Son mis reglas de diseño y mandan sobre cualquier gusto genérico.
2. Su primera línea (`skills: …`) lista skills de diseño: cárgalas con la herramienta Skill y úsalas como criterio de calidad, siempre por debajo de mis reglas.
3. Usa los tokens de la página tal cual, con sus nombres de variable (`var(--primary)`, `var(--border)`…). No inventes paleta.
4. Usa los textos y datos reales del componente, no lorem ipsum.
5. Antes de escribir el mockup, consulta Modern Web Guidance (skill `modern-web-guidance`, o `npx modern-web-guidance@latest search "<tema>"`) y usa la solución nativa que recomiende: popover, dialog, anchor positioning, container queries, view transitions… en vez de JS o librerías viejas.
6. Iconos: si existe `~/.config/agentation/diseno.json` con `iconos`, todos salen de esa librería y estilo. Búscalos con `mcp__mobbin-pro__search_icons` (set y style de ese archivo) y pega el SVG de `mcp__mobbin-pro__get_icon` con `currentColor`. Nada de emojis ni iconos dibujados a mano.

## 4. Referencia

Si hay referencia de Mobbin, búscala con `mcp__mobbin-pro__search_screens` y mírala con `get_screen`. Es inspiración, no una copia.

## 5. Qué armar según el modo

- **rediseno**: una sola propuesta bien resuelta.
- **variantes**: tres direcciones distintas, lado a lado, rotuladas «Variante 1», «Variante 2» y «Variante 3».
- **estados**: vacío, cargando, error, lleno y con texto largo, rotulados. Cada vacío con la forma de su pantalla.
- **tamanos**: el mismo componente a 390, 768 y 1280 px, lado a lado.

Si no hay modo, arma tres variantes.

## 6. Entrega

1. Escribe el mockup en React, en `~/.cache/agentation/mockups/<id>/mockup.tsx`, con el componente de la página como `export default`. Lens Mockups (Vite, :4371) lo compila y lo recarga en vivo mientras lo editas: no hay build ni paso extra.
   - Estilos en `mockup.css` al lado (`import "./mockup.css"`), con los tokens de la página como variables CSS; las fuentes con `@import` de Google Fonts al principio de ese CSS. Sin Tailwind ni otras librerías: solo `react`. Sin imágenes externas (bloques o SVG inline) y sin pedir datos a la red.
   - Arriba, un título corto con el componente y el tipo de mockup. Cada variante, estado o tamaño va en su propio contenedor con `data-frame="<su rótulo>"` (por ejemplo `data-frame="Variante 2 · Tabla"` o `data-frame="Vacío"`): la vista Mockups los separa con eso. Cada cuadro recibe solo un id a partir de su rótulo («Variante 2 · Pulida · Vacío» → `v2-pulida-vacio`) y queda enlazable en `/api/mockups/<id>#<id del cuadro>`; para nombrar una variante al usuario o a otro agente, usa ese link.
   - Interacción simple con estado de React (abrir un menú, cambiar de pestaña) está bien; nada de lógica de negocio.
2. Pasa al catálogo las piezas que valga la pena reusar (las que aparecen más de una vez o que otra pantalla del proyecto va a necesitar): un archivo por pieza en `~/.cache/agentation/catalogo/<workspace>/<NombreEnPascalCase>.tsx`, donde `<workspace>` es el nombre del workspace en kebab-case (el de la carpeta del proyecto, por ejemplo `react-scan-lens`). Cada archivo:
   - Abre con un comentario `/** … */`: qué es en una línea y `@origen <id del mockup>`.
   - Exporta el componente con nombre (`export function TarjetaSesion(…)`), con props tipadas y datos reales por defecto, y sus estilos en línea o en un `.css` con el mismo nombre importado ahí mismo.
   - Exporta `Ejemplo`: la pieza armada con datos reales, que es lo que muestra la vista Componentes.
   - El mockup la importa desde `@catalogo/<workspace>/<Nombre>`. No pases al catálogo lo que es propio de un solo mockup.
3. Regístralo en el historial (el registro arma solo la página que carga tu `mockup.tsx`):
   - Si viene de una anotación: `node ~/.local/bin/agentation-presence.mjs resolver <id> --mockup --resumen "<qué armaste, en una línea>"`
   - Si es suelto: `node ~/.local/bin/agentation-presence.mjs registrar <id> --pedido "<el pedido>" --modo <modo>`
4. Contéstame en dos líneas: qué armaste (de qué mockup partiste y qué piezas del catálogo usaste o agregaste) y el link que imprimió el comando.

No toques el código del proyecto: esto es solo el mockup. Para pasarlo al código, lo pido aparte con "Pasar al código".
