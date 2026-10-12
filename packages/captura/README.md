# Captura

App de captura de la suite Lens, igual a Shotbase. Plan en [PLAN.md](PLAN.md); referencia en [docs/](docs/).

Fase 1 (captura de imagen): barra de captura, selección por área / ventana / pantalla, texto con OCR, temporizador, acceso rápido, bandeja de capturas y capturas fijadas. Vive en la bandeja del sistema; al iniciarla (o abrirla de nuevo) se abre Base.

| Atajo | Acción |
| --- | --- |
| `Ctrl+Shift+5` | Nueva captura (con el último método) |
| `Ctrl+Shift+4` / `3` / `6` | Área / pantalla / ventana |
| `Ctrl+Shift+2` | Capturar texto (queda en el portapapeles) |
| `Ctrl+Alt+V` | Bandeja de capturas |
| `Ctrl+Alt+O` | Editar la última captura |
| `Ctrl+Alt+D` | Abrir Base |

Fase 2 (editor): se abre con "Editar" o con un clic en la tarjeta de acceso rápido, la bandeja o un pin. Herramientas de Shotbase con sus letras (V seleccionar, S formas, T texto, P pixelar, H foco, C contador, D dibujar, M marcador; A flecha, L línea), importar o soltar imágenes, recortar / girar / voltear, y el panel de apariencia (fondo de color, degradado o imagen, padding, ruido, borde, sombra, marco de navegador), tamaños para redes y marca de agua. Ctrl+Z / Ctrl+Shift+Z, Ctrl+C / Ctrl+V / Ctrl+D con anotaciones, Ctrl+Shift+C copia la imagen, Ctrl+S guarda, Ctrl+rueda hace zoom.

La edición no es destructiva: el original queda en `%APPDATA%\dev.josbert.captura\originals\` y el documento del editor en `edits\`; "Listo" guarda la imagen final sobre la captura (y la copia, como Shotbase).

Fase 3 (grabación): modo "Grabación" en la barra (pantalla, ventana o área), con cámara, micrófono y audio del sistema, calidad, 30/60 FPS y cursor visible o no. Mientras graba hay una barra de controles (pausar, reiniciar, descartar, detener) y, en modo área, su contorno; ninguno de los dos sale en el video. `Ctrl+Alt+Enter` detiene, `Ctrl+Alt+P` pausa, `Ctrl+Alt+Retroceso` reinicia. La cámara es una burbuja en pantalla que queda dentro de la grabación.

Cada grabación guarda sus pistas por separado en `%APPDATA%\dev.josbert.captura\recordings\<id>\` (segmentos de pantalla, `cursor.json`, `microphone.wav`, `system.wav`, `metadata.json`) para el editor Motion, y al detener se arma el MP4 final con MediaComposition de Windows (sin ffmpeg). Por ahora la grabación solo funciona en Windows.

Fase 4 (editor Motion): las grabaciones se abren en el editor en modo Motion. Al abrir por primera vez crea zooms automáticos en cada clic (que siguen al cursor, con la pista `cursor.json`). Línea de tiempo con cabezal, dividir (S), recortar arrastrando los bordes, eliminar tramos, velocidad 0,5×–4× (el audio de los tramos acelerados se silencia), pista de zooms (agregar con Z, mover, estirar, porcentaje 100–400 %, "sigue al cursor" o punto fijo). El panel de apariencia es el mismo del editor de imágenes. Espacio reproduce. "Listo" renderiza y reemplaza la grabación (el original queda en `originals\`); "Exportar…" guarda MP4 (720p/1080p/1440p, 10–60 FPS) o GIF.

El render es cuadro por cuadro en la ventana (mediabunny decodifica y codifica H.264 con WebCodecs) y el audio lo pone Windows con MediaComposition, recortado y desplazado según los cortes.

Fase 5 (Base): la biblioteca, con todas las capturas y grabaciones (también las que ya salieron de la bandeja), carpetas con color, etiquetas, notas, renombrar (renombra el archivo), mover y borrar en lote, y búsqueda (`Ctrl+K`) por nombre, notas, etiquetas, resumen y el texto de cada captura. Un indexador en segundo plano lee el texto de cada captura con el OCR de Windows. Ajustes de la app en Base → Ajustes.

Inteligencia (opcional, apagada de fábrica): en Ajustes → Inteligencia se descarga un modelo de visión (SmolVLM2 2.2B o Qwen2.5-VL 3B, desde Hugging Face) y llama.cpp (build b11191 para CPU) a `%APPDATA%\dev.josbert.captura\intelligence\`. El servidor de llama.cpp corre solo en 127.0.0.1:8131 y se apaga con la app; escribe título, resumen y etiquetas de cada captura. El texto de la captura se le pasa como no confiable.

Fase 6 (scroll y web): "Scroll" en la barra convierte el área, ventana o pantalla elegida en una captura con scroll: la página baja sola (eventos de rueda) o a mano, y los cuadros se unen buscando cuánto se movió el contenido por huellas de filas; los encabezados y pies fijos no se repiten. Una ventana al costado muestra cómo va (y no sale en la captura). El modo "Web" captura una URL sin pasar por servicios externos: un WebView2 fuera de la pantalla la abre y el protocolo de DevTools de Chromium emula el dispositivo (escritorio, tablet, móvil), el modo oscuro, oculta chats y avisos de cookies, recorre la página para cargar las imágenes perezosas y saca la página completa (hasta 16 384 px de alto).

Fase 7 (cuenta y nube): enlaces para compartir en `captura.josbert.dev/s/<código>`, con una página pública (imagen o video, título, fecha, vistas, descargar, copiar enlace) y vista previa para chats. Se comparte desde la tarjeta de acceso rápido, Base, el pin y los editores; el enlace queda en el portapapeles. Si la captura se edita, "Actualizar la versión compartida" sube la nueva al mismo enlace; "Dejar de compartir" borra el archivo del servidor. Base tiene la vista "Compartidos" con las vistas de cada enlace. La sesión se inicia en Base → Ajustes → Cuenta (cuentas propias de Captura). El servidor es `packages/captura-cloud` (Node + MySQL en Docker, archivos en el disco del VPS); ver su `DEPLOY.md`. Sin planes ni pagos por ahora.

Shotbase usa ⇧⌘V para la bandeja; en Windows `Ctrl+Shift+V` es "pegar sin formato", por eso va con `Ctrl+Alt`.

## Desarrollo

```sh
pnpm dev                                # UI en WSL, http://localhost:5195
bash scripts/build-windows.sh --run     # compila en Windows (debug) y abre la app
bash scripts/build-windows.sh --check   # solo cargo check
```

La app de Windows carga la UI del servidor de Vite, así que los cambios de UI se ven sin recompilar. Rust se compila en `C:\Users\<usuario>\dev\captura` con el Rust de Windows.

Las capturas se guardan en `Imágenes\Captura` (se cambia en Opciones) y el historial en `%APPDATA%\dev.josbert.captura\history.json`.
