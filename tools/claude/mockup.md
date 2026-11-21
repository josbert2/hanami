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

## 2. Aplica mi estilo

1. Lee `~/.config/agentation/mockup-prompt.md` con Read. Son mis reglas de diseño y mandan sobre cualquier gusto genérico.
2. Su primera línea (`skills: …`) lista skills de diseño: cárgalas con la herramienta Skill y úsalas como criterio de calidad, siempre por debajo de mis reglas.
3. Usa los tokens de la página tal cual, con sus nombres de variable (`var(--primary)`, `var(--border)`…). No inventes paleta.
4. Usa los textos y datos reales del componente, no lorem ipsum.
5. Antes de escribir el HTML/CSS/JS, consulta Modern Web Guidance (skill `modern-web-guidance`, o `npx modern-web-guidance@latest search "<tema>"`) y usa la solución nativa que recomiende: popover, dialog, anchor positioning, container queries, view transitions… en vez de JS o librerías viejas.
6. Iconos: si existe `~/.config/agentation/diseno.json` con `iconos`, todos salen de esa librería y estilo. Búscalos con `mcp__mobbin-pro__search_icons` (set y style de ese archivo) y pega el SVG de `mcp__mobbin-pro__get_icon` con `currentColor`. Nada de emojis ni iconos dibujados a mano.

## 3. Referencia

Si hay referencia de Mobbin, búscala con `mcp__mobbin-pro__search_screens` y mírala con `get_screen`. Es inspiración, no una copia.

## 4. Qué armar según el modo

- **rediseno**: una sola propuesta bien resuelta.
- **variantes**: tres direcciones distintas, lado a lado, rotuladas «Variante 1», «Variante 2» y «Variante 3».
- **estados**: vacío, cargando, error, lleno y con texto largo, rotulados. Cada vacío con la forma de su pantalla.
- **tamanos**: el mismo componente a 390, 768 y 1280 px, lado a lado.

Si no hay modo, arma tres variantes.

## 5. Entrega

1. Escribe un único documento HTML autocontenido en `~/.cache/agentation/mockups/<id>/mockup.html`: CSS en un `<style>`, sin JavaScript, sin imágenes externas (bloques o SVG inline). Solo se permite un `<link>` a Google Fonts. Arriba, un título corto con el componente y el tipo de mockup. Cada variante, estado o tamaño va en su propio contenedor con `data-frame="<su rótulo>"` (por ejemplo `data-frame="Variante 2 · Tabla"` o `data-frame="Vacío"`): la vista Mockups de Workspaces los separa con eso.
2. Regístralo en el historial:
   - Si viene de una anotación: `node ~/.local/bin/agentation-presence.mjs resolver <id> --mockup --resumen "<qué armaste, en una línea>"`
   - Si es suelto: `node ~/.local/bin/agentation-presence.mjs registrar <id> --pedido "<el pedido>" --modo <modo>`
3. Contéstame en dos líneas: qué armaste y el link que imprimió el comando.

No toques el código del proyecto: esto es solo el mockup. Para pasarlo al código, lo pido aparte con "Pasar al código".
