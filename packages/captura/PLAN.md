# Captura — plan

App de productividad de la suite Lens / Workspaces / Mochi: captura, grabación y edición, multiplataforma (Windows + macOS).
Referencia funcional completa: [docs/referencia-shotbase.md](docs/referencia-shotbase.md).

Objetivo: **igual a Shotbase** en features, flujos, estructura de pantallas y comportamiento (barra de captura, tarjeta flotante, bandeja, editor, Motion, Base, ajustes, onboarding). Misma paleta base (zinc + sky, que son colores de Tailwind).

Lo único que no se toma de Shotbase: su código descompilado, sus archivos (wallpapers, sonidos, íconos, música) y su marca. Esos se hacen propios.

Encaje en la suite: paquete `packages/captura` del monorepo, mismo patrón que `workspaces-desktop` (Tauri 2 compilado en Windows con `scripts/build-windows.sh`; la UI en Vite+ / React 19 sirviéndose desde WSL mientras se desarrolla). Login y sync con Lens Sync cuando llegue la fase de nube.

## Stack

| Capa | Elección | Por qué |
| --- | --- | --- |
| Shell de escritorio | Tauri 2 (Rust) + React + Vite | Un solo código, binario liviano, Rust para lo nativo |
| Captura de imagen | crate `xcap` (pantallas y ventanas) + overlay transparente por monitor para elegir área | Funciona igual en Windows y Mac |
| Grabación | Windows: Windows.Graphics.Capture (`windows-capture`). Mac: ScreenCaptureKit (`screencapturekit`) | APIs modernas de cada sistema, con buen rendimiento |
| Audio | `cpal` para micrófono; WASAPI loopback (Win) / ScreenCaptureKit (Mac) para el audio del sistema | |
| Cursor y clics | Hook global (`rdev`) guardado como pista de eventos aparte | Permite zoom automático y cursor suavizado al editar |
| Codificación | ffmpeg como sidecar | Probado y multiplataforma; después se puede pasar a encoders por hardware |
| Editor de imagen | Canvas en React (Konva) | Anotaciones, fondos, marcos y sombras sin pelear con lo nativo |
| Editor de video | Preview en WebGL dentro del webview; export en Rust con el mismo modelo de composición | Lo que se ve en el preview tiene que ser lo que se exporta |
| OCR | Windows.Media.Ocr / Apple Vision (nativos, gratis, offline) | |
| Biblioteca local | SQLite + FTS5 en la máquina del usuario | Base embebida del cliente (el backend sí va en MySQL) |
| IA local | llama.cpp con un modelo de visión GGUF (Qwen-VL chico); opcional, el usuario lo descarga | MLX es solo de Mac; llama.cpp corre en los dos |
| Backend | API en Docker + MySQL 8, archivos en R2 | Mismo stack que el resto de mis proyectos |
| Página de compartidos | Web pública (Vite + React) servida por el backend | |
| Captura de webs | Playwright en el backend | En vez de pagar ScreenshotOne |
| Actualizaciones | Updater de Tauri, con firma | |

Referencia útil: **Cap** (cap.so) es open source, hecho en Tauri + Rust, y ya resuelve grabación multiplataforma con zoom automático. Sirve para estudiar cómo lo hicieron; ojo con su licencia (AGPL) antes de reutilizar código.

## Fases

1. **Base y captura de imagen.** App en la bandeja del sistema, atajos globales, captura de área/ventana/pantalla, temporizador, tarjeta flotante con copiar/guardar/editar.
2. **Editor de imagen.** Anotaciones (forma, flecha, texto, pixelado, spotlight, contador, dibujo, marcador), recorte, fondos y gradientes, marco de ventana, sombras, presets para redes.
3. **Grabación.** Pantalla + cursor + cámara + micrófono + audio del sistema en pistas separadas; pausa, reinicio y cancelación.
4. **Editor de video.** Línea de tiempo, cortes, velocidad, zoom automático en clics, cursor suavizado, burbuja de cámara, export MP4/GIF.
5. **Biblioteca.** Historial, carpetas, etiquetas, búsqueda por OCR; IA local opcional para título, resumen y tags.
6. **Captura con scroll y de páginas web.**
7. **Cuenta y nube.** Login, enlaces para compartir con contador de vistas, sincronización, planes y prueba gratis.

Cada fase se puede usar sola. Desarrollo y pruebas en Windows primero; Mac cuando haya un equipo para compilar.

## Decisiones pendientes

- Nombre definitivo dentro de la suite.
- Auth: reusar las cuentas de Lens Sync o un proveedor (Clerk, como Shotbase).
- La captura y la grabación tienen que correr del lado de Windows (no en WSL): el núcleo en Rust va dentro del binario de Tauri.
- Pagos: Stripe, Lemon Squeezy o Paddle (estos dos últimos manejan impuestos).
- Si el editor de video usa un renderer propio en Rust (wgpu) o compone con ffmpeg al exportar.
