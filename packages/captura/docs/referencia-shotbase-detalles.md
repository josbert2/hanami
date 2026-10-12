# Shotbase 1.5.0: detalles recuperados por decompilación

Complemento de `referencia-shotbase.md`. Cubre los vacíos que el inventario estático dejó abiertos. Fuente: el proyecto de Ghidra 12.1.4 sobre el slice arm64 (`Shotbase-arm64`), consultado en modo headless y de solo lectura, más lecturas directas de `__const`/`__data` del Mach-O. Nada se ejecutó.

**Cómo leer este documento**

- **[E]** significa evidencia directa. Se indica la dirección de la función (`FUN_1xxxxxxxx`) o del dato. Las direcciones son del slice arm64.
- **[I]** significa inferencia: se deduce por el orden de los casos, por la cercanía en el binario o por el nombre.
- Las teclas se escriben como en macOS: ⌘ Command, ⇧ Shift, ⌥ Option, ⌃ Control, ↩ Return, ⌫ Delete.
- Es una referencia para reimplementar la app de forma independiente. Describe valores y comportamientos, no copia código.

---

## 1. Atajos de teclado

### 1.1 Cómo están guardados

- **[E]** Cada combinación se arma con la función `FUN_101216dac(tecla, modificadores)`. La tecla es un índice a una tabla propia, `DAT_1022192f0`, que la traduce a un keycode virtual de macOS. El orden de la tabla es `a…z`, después `0…9` y luego las teclas especiales. Por ejemplo, el índice 0x1f es `kVK_ANSI_5` (0x17), 0x32 es Return (0x24), 0x6b es Escape (0x35) y 0x6c es Delete (0x33).
- **[E]** Los modificadores vienen como flags de `NSEvent` (0x100000 ⌘, 0x20000 ⇧, 0x80000 ⌥, 0x40000 ⌃). La función los convierte a la máscara de Carbon: cmd 0x100, shift 0x200, option 0x800, control 0x1000.
- **[E]** `HotkeyManager` primero busca un combo personalizado en el diccionario `hotkey_custom_combos`, que guarda un Int64 por acción (keycode + modificadores). Si no hay, usa el valor por defecto. Las acciones desactivadas van en `hotkey_disabled_actions` (`FUN_10040fd34`).
- **[E]** `Shotbase.hotkeyDefaultsVersion` vale 2. Si la clave no existe y no hay preferencias `Shotbase.*` previas, la app corre una migración (`FUN_100411c00`) y graba la versión (`FUN_100410220`).

### 1.2 Atajos globales por defecto ([E] `FUN_10040f7b4`)

La tabla de saltos está en `0x102191a10`. Se indexa con el orden del enum `HotkeyAction`, que sale de la reflexión de Swift.

| # | Acción (`HotkeyAction`) | Etiqueta en Ajustes | Atajo por defecto |
|---|---|---|---|
| 0 | newCapture | "New capture" | ⇧⌘5 |
| 1 | captureTray | "Open Capture Tray" | ⇧⌘V |
| 2 | openLatestCapture | "Edit latest capture" | ⌥⌘O |
| 3 | captureText | "Capture text" | ⇧⌘2 |
| 4 | captureWebpage | "Capture webpage" | — (sin atajo) |
| 5 | captureArea | "Capture area" | ⇧⌘4 |
| 6 | capturePreviousArea | "Capture previous area" | — |
| 7 | captureDisplay | "Capture display" | ⇧⌘3 |
| 8 | captureWindow | "Capture window" | ⇧⌘6 |
| 9 | recordArea | "Capture area" (sección de grabación) | — |
| 10 | recordDisplay | "Capture display" (grabación) | — |
| 11 | recordWindow | "Capture window" (grabación) | — |
| 12 | stopRecording | "Stop recording" | ⌃⌘↩ |
| 13 | restartRecording | "Restart recording in progress" | ⌥⌘⌫ |
| 14 | pauseResumeRecording | "Pause/resume recording" | ⌥⌘P |
| 15 | openDashboard [I] | (no aparece en Ajustes) | ⌥⌘D |

Notas:

- **[I]** El caso 15 tiene atajo, pero la reflexión solo lista 15 nombres. Que sea `openDashboard` sale del inventario anterior.
- **[E]** La migración v2 (`FUN_100411c00`) usa ⇧⌘R para alguna acción. No se identificó cuál.
- **[E]** Hay dos rutas más que también registran ⇧⌘5 y ⇧⌘2: el arranque del `HotkeyManager` (`FUN_10040be18`) y el onboarding o coach mark (`FUN_10073d85c`, `FUN_10073e5fc`). En el onboarding, ⇧⌘5 es "el atajo" que se enseña.

### 1.3 Sección de Ajustes → Shortcuts ([E] `FUN_100941a80`, `FUN_100941d18`, `FUN_100941f88`)

| Sección | Subtítulo | Filas, en orden |
|---|---|---|
| General | "Set shortcuts for common actions like creating captures and opening the tray." | New capture · Open Capture Tray · Edit latest capture · Capture text · Capture webpage |
| Screenshots | "Choose shortcuts for capturing areas, displays, or windows." | Capture area · Capture display · Capture window · Capture previous area |
| Screen recordings | "Manage shortcuts for starting, stopping, and resuming screen recordings." | Capture area · Capture display · Capture window · Stop recording · Restart recording in progress · Pause/resume recording |

### 1.4 Atajos locales

| Contexto | Atajo | Evidencia |
|---|---|---|
| Tarjeta de Quick Access bajo el cursor: cerrar (`closeHoveredHotKey`) | ⌘W | [E] `FUN_1006e30e4` registra ⌘W y ⌘E. Cuál es cuál es [I], por el orden de declaración (close y luego open). |
| Tarjeta de Quick Access bajo el cursor: abrir en el editor (`openHoveredHotKey`) | ⌘E | [E]/[I] igual que arriba |
| Cerrar el Capture Tray o la vista previa de scroll | Esc, sin modificadores | [E] `FUN_1006bcd70`, `FUN_1006bfdd0` |
| Búsqueda en el Dashboard | ⌘K | [E] (inventario) |
| Herramientas del editor (letra que muestra el tooltip) | ver §1.5 | [E] |

### 1.5 Herramientas del editor: orden, icono y letra ([E] `FUN_100e01590`, `FUN_100e011ac`)

Cada descriptor de herramienta guarda un icono SF, un título y una letra de atajo (un string de un carácter en `0x1021f3230…`, `0x1021deeb0…`).

| Orden | Herramienta | Icono SF | Tecla |
|---|---|---|---|
| 1 | Select | `cursorarrow` | V |
| 2 | Shapes | `triangle.fill` | S |
| 3 | Text | `character.cursor.ibeam` | T |
| 4 | Pixelate | `text.redaction` | P |
| 5 | Spotlight | `inset.filled.lefthalf.rectangle` | H |
| 6 | Count | `1.circle.fill` | C |
| 7 | Draw | `pencil.tip` | D |
| 8 | Marker | `highlighter` | M |

- **[E]** En la misma tabla de constantes aparecen "A" (con el texto "Arrow") y "L". **[I]** Probablemente son los atajos de los subtipos de Shapes: flecha (A) y línea (L).
- **[I]** La letra sola, sin modificadores, activa la herramienta. La lógica está en `EditorKeyboardManager` y no se trazó.

---

## 2. Valores por defecto y rangos

### 2.1 Preferencias de la app ([E] carga en `FUN_100611430`, guardado en `FUN_100613ed4`)

Valor que se usa cuando la clave no existe:

| Clave `Shotbase.` | Defecto |
|---|---|
| setAsDefaultCaptureTool | true |
| defaultScreenshotFormat | "png" |
| defaultRecordingQuality | "high" |
| captureQuality | "high" |
| recordingCaptureQuality | "high" |
| hideDesktopIconsDuringCapture | true |
| askForCaptureNameAfterCapture | false |
| freezeScreenDuringScreenshotSelection | true |
| openScreenshotInEditorAfterCapture | false |
| copyScreenshotToClipboardAfterCapture | true |
| showScreenshotQuickAccessOverlayAfterCapture | true |
| copyScreenshotToClipboardAfterEditing | true |
| pinScreenshotToScreenAfterCapture | false |
| captureScreenshotAreaOnMouseRelease | false |
| createRecordingZoomsAutomatically | true |
| openRecordingInEditorAfterCapture | false |
| copyRecordingToClipboardAfterCapture | false |
| showRecordingQuickAccessOverlayAfterCapture | true |
| copyRecordingToClipboardAfterEditing | false |
| openWebCaptureInEditorAfterCapture | false |
| copyWebCaptureToClipboardAfterCapture | false |
| showWebCaptureQuickAccessOverlayAfterCapture | true |
| startRecordingAreaOnMouseRelease | false |
| showRecentInMenuBar | true |
| launchAtLoginEnabled | true |
| appSoundsEnabled | true |
| aiAnnotationEnabled | false (`boolForKey`) |
| pauseAIAnnotationsWhileRecording | true |
| hideAISummarySetupPrompt | false |
| aiRegenerate{Title,Summary,Tags}AfterEditorSave | false |
| disableSystemScreenshotShortcuts, deviceSetupComplete, requiresNativeSignIn | false (`boolForKey`) |
| selectedDashboardSettingsTab | 0 (general). Un índice fuera de rango (7) vuelve a 0. Si `selectedDashboardTab` valía "account", se migra a "settings" con la pestaña 5 (account). |

Valores crudos de los enums ([E], tomados del guardado):

- `appTheme`: `light | dark | system`
- `historyRetentionPeriod`: `never | 1day | 3days | …`. El resto no se decodificó, pero el inventario anterior da 1 semana, 1 mes y forever.
- `quickAccessDismissDelay`: `none | threeSeconds | fiveSeconds | tenSeconds`
- `captureTrayFilter`: `screenshots | recordings | …`
- `aiAnnotationModelDownloadState`: `notDownloaded | downloading | downloaded`

El valor por defecto de estos cuatro enums vive en el inicializador de la propiedad y **no se recuperó**.

### 2.2 Herramientas de anotación (`@AppStorage`)

| Herramienta | Clave | Defecto | Evidencia |
|---|---|---|---|
| Shapes (cuadrado y círculo) | fillType / fillColorHex / borderWidth / borderStyle / borderColorHex | "fill" / "#FF3B30" / "thin" / "none" / "#1E1E1E" | [E] `FUN_1009bd0fc` |
| Shapes (línea) | colorHex / strokeWidth | "#FF3B30" / "thin" | [E] |
| Shapes (flecha) | colorHex / strokeWidth / arrowType | "#FF3B30" / "thin" / "standard" | [E] |
| Shapes | lastSelectedType | "square" | [E] |
| Text | colorHex / hasManuallySetColor / fontStyle / fontSize / textStyle / alignment | "" (automático) / false / "simple" / 40 / "standard" / "left" | [E] `FUN_1009bfd80` |
| Count | counterType / startingIndex / fontSize / backgroundColorHex | "numbers" / 1 / 30 / "#FF3B30" | [E] `FUN_1009b73c8` |
| Draw | strokeColorHex / strokeWidth | "#FF3B30" / "thin" | [E] `FUN_1009b9014` |
| Marker | strokeColorHex / strokeWidth | "#FF3B30" / "thin" | [E] `FUN_1009ba35c` |
| Pixelate | pixelationLevel | 8 (Int) | [E] `FUN_1009bbfe0` |
| Spotlight | opacity | 0.6 | [E] `FUN_1009bf03c` |

- **[E]** También aparecen como colores de herramienta `F34822` (en varias vistas del panel de anotación, `FUN_100a2e34c`, `FUN_100a3db18`, etc.) y `FF9D42`. **[I]** Pueden ser variantes de acento o hover.

### 2.3 Sliders del inspector

El slider propio del editor recibe: etiqueta, tipo de valor (0 = porcentaje, 1 = número entero, 2 = multiplicador, 3 = segundos), mínimo, máximo, si está deshabilitado y un valor de reinicio opcional (con doble clic o "Reset"). Los rangos son pares de `double` en `__const`.

| Panel | Control | Tipo | Rango | Reinicio | Evidencia |
|---|---|---|---|---|---|
| Appearance · Background | Padding | % | 0–35 | — | [E] `FUN_100cc568c` |
| Appearance · Background | Blur | % | 0–100 | — | [E] `FUN_100cc4744` |
| Appearance · Background | Noise | % | 0–100 | — | [E] misma función |
| Appearance · Border | Radius | entero | 0–100 | — | [E] `FUN_100cc0610` |
| Appearance · Border | Thickness | entero | 0–60 | — | [E] `FUN_100cbd704` |
| Appearance · Shadow | Opacity | % | 0–100 | — | [E] `FUN_100cc7910` |
| Appearance · Shadow | Blur | % | 0–100 | — | [E] misma función (también hay "Position") |
| Appearance · Browser | Size (escala del marco) | multiplicador | 90–300 | 100 | [E] `FUN_100cc921c` |
| Overlays · Watermark | Size | % | 0–200 | — | [E] `FUN_100cdd2e4` |
| Overlays · Watermark | Inset | % | 0–100 | — | [E] misma función |
| Overlays · Scene Shadows | Opacity | % | 0–100 | — | [E] `FUN_100ce31b8` |
| Orientation / Motion | Scale | multiplicador | 100–400 | — | [E] `FUN_100cf0198`, `FUN_100cfb0d0` |
| Cursor | Size | multiplicador | 100–500 | — | [E] `FUN_100cd0890` |
| Cursor | Rotate | entero (grados) | −180–180 | — | [E] misma función |
| Cursor · Smoothing | Tilt | % | 0–200 | 100 | [E] `FUN_100cd3ec0` |
| Cursor · Smoothing | Snappiness (tension) | entero | 50–500 | 280 | [E] |
| Cursor · Smoothing | Drag (friction) | entero | 5–80 | 28 | [E] |
| Cursor · Smoothing | Weight (mass) | multiplicador | 10–500 | 100 | [E] |
| Camera | Roundness | % | 0–100 | 40 | [E] `FUN_100ceb4d8` |
| Camera | Size | % | 20–100 | 40 | [E] |
| Camera | Shrink size | % | 25–80 | 70 | [E] `FUN_100cecf24` |
| Motion Blur | Cursor (fuerza) | % | 0–500 | 400 | [E] `FUN_100cf5ea4`. El reinicio es el valor por defecto × 100. |
| Motion Blur | Zoom (fuerza) | % | 0–500 [I] | 50 | [E] |
| Motion Blur | Capture (fuerza de movimiento) | % | 0–500 [I] | 100 | [E] |
| Motion Blur | Shutter (ángulo) | entero | 0–360 | 50 | [E] |
| Advanced Zoom | Zoom Amount | % | 0–300 | 8 | [E] |
| Advanced Zoom | Zoom Cap | entero | 0–120 | 2 | [E] |
| Advanced Zoom | Trail Frames | entero | 0–8 | 0 | [E] |
| Advanced Zoom | Trail Opacity | % | 0–40 | 0 | [E] |

Notas:

- **[E]** Motion blur por defecto (`FUN_10025ffac`, constantes en `0x102182460`): enabled = true. Los seis `double` siguientes, en orden de campo, valen 4.0, 0.5, 1.0, 50.0, 0.08 y 2.0. Los dos últimos valen 0.
- **[I]** Ese orden de campo se lee como cursorStrength, zoomStrength, captureMovementStrength, shutterAngle, zoomBlurAmountMultiplier y zoomBlurMaxAmount. Los dos en 0 serían transformTemporalExposureCap y transformTrailOpacity. La asignación por posición coincide con los reinicios de la tabla.
- **[E]** El zoom guardado de Motion Effects (`Shotbase.motionEffect.zoom`) se acota a un máximo de 400 al leerlo (`FUN_100b2d048`).
- **No recuperado:** el valor inicial de Padding, Radius, Shadow, Blur, Noise, Inset y Scale. Esos sliders no tienen reinicio y su valor sale del estado por defecto del documento (`CaptureEditorState`), que no se localizó. También faltan los rangos de pixelación, opacidad del spotlight, perspectiva, rotación 3D, volumen de audio, velocidad de segmento y tamaño de texto o contador.

### 2.4 Captura y exportación

- **[E]** Temporizador: `threeSeconds`, `fiveSeconds` y `tenSeconds` ("3 Seconds", "5 seconds", "10 Seconds"), además de `none`. El selector está en `FUN_10078ff94`. El valor por defecto de `Shotbase.timerDuration` no se recuperó.
- **[E]** Exportación de video: las claves `motionExport.{selectedTab,format,frameRate,quality,resolution}` existen (`FUN_100281518`). Sus valores por defecto no se recuperaron. Los valores posibles están en el inventario §5.5.
- **[E]** Vista previa Motion: `editor.motionPreviewQuality` y `editor.motionPreviewLowPower` (`FUN_100dd9a74`). El modo de bajo consumo limita la reproducción a 30 FPS.

---

## 3. Colores y presets

### 3.1 Presets de gradiente del fondo ([E] `FUN_100ca6118`, arrays en `0x1027fd340…0x1027fdc28`)

Son 29 presets, indexados del 0 al 28 (`selectedGradientPresetIndex`). Cada uno es una lista de 2 a 4 colores en hex, que se convierten con `Color(.sRGB, r/255, g/255, b/255)`. También aceptan hex de 3 dígitos.

| # | Stops | # | Stops |
|---|---|---|---|
| 0 | 111111 → 444444 | 15 | 127881 → F0F1F2 → E59B80 |
| 1 | 888888 → BBBBBB | 16 | ECDFD0 → 9C6644 |
| 2 | EEEEEE → FFFFFF | 17 | D1F0D7 → 50B386 → 0B251B |
| 3 | F3D7EA → E436AB → 710BB9 → 150631 | 18 | 160033 → 7629BA → DBA2FF |
| 4 | FCBF49 → FEE2AD | 19 | 00511B → 199702 → BFFB2D |
| 5 | EEDAF1 → EEA0BD → 6B35B5 | 20 | FF2567 → FADBDF |
| 6 | FF6433 → 7B2EFF | 21 | CCD5AE → D4A373 |
| 7 | E9EDC9 → FFFFFF | 22 | FF4D00 → FFB202 |
| 8 | 7207B9 → 47BFE3 → 7DFADB | 23 | 73E8CE → E7CDF7 → 7360F1 |
| 9 | 108658 → B5CF00 → F9F935 | 24 | 0DCBFE → 4660FF |
| 10 | B30C4E → 5A507F → 038DAA | 25 | 43E97E → 36F9D4 |
| 11 | E4668D → 8C34AC → 4B1074 | 26 | 789B8B → F5FEF9 |
| 12 | 041068 → 00A3CF → C1EDF6 | 27 | B16735 → 183741 |
| 13 | 0D071D → 9A0309 → FDB307 | 28 | EDF2FB → ABC4FF |
| 14 | 3F37C9 → 8C87DF | | |

- **[I]** Los stops son equidistantes. La dirección del gradiente y los nombres de los presets no se recuperaron, y no parece haber nombres.
- Los "2 colores personalizados" del inventario corresponden a `gradientColor1Hex` y `gradientColor2Hex`.

### 3.2 Paleta de 18 colores con tonos derivados ([E] tabla `0x1027be360`, búsqueda en `FUN_10027cbb4`)

Es un diccionario de 18 entradas indexado por el hex base en mayúsculas. Si no encuentra la clave, cae en `FF2754`. **[I]** Por la ubicación del único llamador (`FUN_100897254`, zona del Dashboard), es la paleta de colores de carpetas o chips. Cada entrada trae el color base y seis tonos. **[I]** Los tonos parecen ser: fondo claro, fondo oscuro, texto oscuro, texto claro, borde claro y borde oscuro.

| Base | Tonos | Base | Tonos |
|---|---|---|---|
| FF2754 | FFE8EE 3D111C C9002B FF8EA6 FFD9E2 521526 | 02B372 | DFF8EE 063426 008454 86E4BF C9F1E2 084735 |
| FE2C90 | FFE7F3 3D112B C7006A FF94C8 FFD6EA 54163B | 00C43E | DCF9E6 063719 008F2D 83EBA4 C4F3D5 084A22 |
| EC2EF9 | FDE8FF 39113D B800C4 F59AFF FBD6FF 4D1654 | 60C701 | ECF9DC 213807 478F00 BCEB82 E0F3C4 2D4C09 |
| 9544FF | F0E8FF 28183F 6B21D8 C3A2FF E6D8FF 352052 | F3A801 | FFF3D9 3C2A05 A87200 FFD681 FFE9BF 523907 |
| 4E3DF8 | EAE9FF 1D1A3F 3021C6 A9A3FF DCDAFF 272255 | FF8F00 | FFF0DC 3D2505 B46500 FFC178 FFE3C2 543308 |
| 0277FE | E3F0FF 0B243E 005CC8 8DC5FF D1E7FF 0E3155 | FF5D05 | FFEBDD 3D1A07 B63E00 FFA477 FFDDC7 54240A |
| 01A9FF | E0F5FF 063044 007BBF 8DDCFF CCEEFF 08415C | FF2531 | FFE7E9 3D1014 C4000B FF8C93 FFD6DA 54161B |
| 019EED | E0F4FF 062D40 0074AD 8AD6FA CCECFF 083D58 | CFA742 | F9F1DD 352B12 846700 E7CD86 F3E6C4 493B19 |
| 02B7C3 | DDF8FA 063639 00868F 87E3EA C7F0F4 08494D | C77E41 | F8ECDF 332213 87501F E6B083 F2DEC8 47301B |

### 3.3 Otros gradientes de marca ([E])

| Uso | Definición | Evidencia |
|---|---|---|
| Gradiente de marca (onboarding o splash) | Lineal de topLeading a bottomTrailing: 0098FF (0) → D000FF (0.35) → E9685E (0.58) → FF9C00 (1.0) | `FUN_10069a1a4`, también `FUN_100ef0904` y `FUN_100ef0a88` |
| Insignias según estado [I] | estado 0: radial 00A6F4 → 006FFF. Estado 1: lineal de leading a trailing F47600 → FFB200. Resto: B700F4 → 9900FF | `FUN_100bbbe9c` |
| Otra paleta del onboarding [I] | FFFFFF, E3FCFF, 5EB0FA, 2960B3, FFE66D | `FUN_1006d0294` |
| Marco del navegador | 202124 / DEE1E6 (Chrome); 73737D, ECE4EB, F2EDE7, 808089, 9F9F9F (Arc o Safari) | `FUN_100a5f3b4`, `FUN_100a5a2ac` |

### 3.4 Presets de marco del lienzo (Frame) ([E] `FUN_10027d6a4`, `FUN_10027d894`, `FUN_10027d9f4`, `FUN_10027db5c`)

Cada preset guarda: id, relación numérica, etiqueta de la relación, título, ancho × alto en px y grupo.

| Grupo | id | Título | Relación | Px |
|---|---|---|---|---|
| Standard | wide | Wide | 16:9 | 1920 × 1080 |
| Standard | vertical | Vertical | 9:16 | 1080 × 1920 |
| Standard | square | Square | 1:1 | 1080 × 1080 |
| Standard | classic | Classic | 3:4 | 1080 × 1440 |
| Standard | portrait | Portrait | 4:5 | 1080 × 1350 |
| Standard | tall | Tall | 2:3 | 1080 × 1620 |
| Instagram | insta-post | Post | 1:1 | 1080 × 1080 |
| Instagram | insta-portrait | Portrait | 4:5 | 1080 × 1350 |
| Instagram | insta-story | Story | 9:16 | 1080 × 1920 |
| X (Twitter) | x-post | Post | 1:1 | 1080 × 1080 |
| X (Twitter) | x-wide-post | Wide Post | 16:9 | 1200 × 675 |
| X (Twitter) | x-cover | Cover | 3:1 | 1500 × 500 |
| YouTube | yt-banner | Banner | 16:9 | 2560 × 1440 |
| YouTube | yt-thumbnail | Thumbnail | 16:9 | 1280 × 720 |
| YouTube | yt-video | Video | 16:9 | 1920 × 1080 |

---

## 4. Orden de elementos en la interfaz

| Superficie | Orden | Evidencia |
|---|---|---|
| Barra de captura: modos | screenshot · record · webpage. Texto aparte con su propio atajo. | [E] orden del enum; [I] que coincida con el orden visual |
| Barra de captura: métodos | Display (`display`) · Window (`macwindow`) · Area (`arrow.up.left.and.arrow.down.right.rectangle.fill`) | [E] `FUN_1007891e4` |
| Barra de captura: temporizador | 3 Seconds · 5 seconds · 10 Seconds, más "none" | [E] `FUN_10078ff94` |
| Ajustes de grabación: audio | All audio · Selected apps ("Apps: …") | [E] `FUN_10078dfe8` |
| Herramientas del editor | Select · Shapes · Text · Pixelate · Spotlight · Count · Draw · Marker | [E] `FUN_100e01590` |
| Pestañas del inspector | orientation · appearance · overlays · frame · cursor · camera · audio · motionDebug · textEffects | [E] orden del enum; [I] que sea el orden visual |
| Pestañas de Ajustes | general · captures · intelligence · captureTray · shortcuts · account · about. El índice 5 es account. | [E] `FUN_100611430` |
| Menú: sección de captura | New Capture (`viewfinder`) · Capture Screenshot · Capture Recording (`video.fill`) · Capture Web Page (`globe`) · Capture Area · Capture Display (`display`) · Capture Window (`macwindow`) · Capture Text (`text.viewfinder`) | [I] por orden de dirección de los closures (`FUN_1000bd8e4`…`FUN_1000bdeec`) |
| Menú: navegación | Open Base (`folder.fill`) · Capture Tray (`tray.fill`) · Open Recent | [I] `FUN_1000bbfd4`, `FUN_1000bc258` |
| Menú: pie de app | About Shotbase... · Check for Updates... · Settings · Send Feedback · Quit | [E] orden dentro de `FUN_1000bc334` |
| Menú: ayuda | Help Page · Release Notes · Send feedback · Open Shotbase Website | [E] `FUN_1000be068` |
| Menú: onboarding restringido | Restart onboarding · Quit app | [E] `FUN_1000ba1d0` |
| Menú de comandos del editor | Save and Exit · Show in Finder · Open Recent · Delete | [E] `FUN_1000af13c` |
| Tarjeta del Capture Tray (al pasar el cursor) | Close / "Remove from tray" (`xmark`) · Pin (`pin.fill`) | [E] `FUN_100f2f79c` |
| Pin flotante (barra) | Close · Open in Editor · Copy to Clipboard · Create Share Link · Lock/Unlock · Zoom · Opacity | [E] `FUN_1006f6be4` |
| Segmento del timeline (menú) | Hide/Show cursor (`cursorarrow.slash`) · Split at current time (`scissors`) · Clear trims · Merge with next · Merge with previous | [E] `FUN_100bd2428` |

**No recuperado:** el orden exacto de los botones de la tarjeta de Quick Access. Los callbacks se declaran en este orden: onSave, onDelete, onOpenInEditor, onDismiss, onPin, onUndoRemove, onShareLink, onCopy… **[I]** Ese podría ser el orden visual. La barra superior del editor tampoco se trazó. Por los campos sería: close, name, Static/Motion, crop, share, export, done **[I]**.

---

## 5. Tamaños de ventanas y paneles

| Ventana o panel | Tamaño | Evidencia |
|---|---|---|
| Dashboard ("Shotbase - Dashboard") | contentRect inicial 1200 × 800; mínimo 900 × 600 | [E] `FUN_1006aeefc` (d2/d3 = ancho/alto), `FUN_1006c2440`; [I] que el kind 0 sea el Dashboard |
| Onboarding ("Welcome to Shotbase") | contentRect inicial 1200 × 750 | [E] `FUN_1006aeefc`, kind 1 |
| Editor ("Shotbase - Editor") | contentRect inicial 1000 × 700; mínimo 980 × 760; máximo 10000 × 10000. Barra de título transparente, fullSizeContentView. | [E] `FUN_1006aeefc` (kind 6), `FUN_1006c5c28` |
| Barra de captura (`captureOverlay`) | fija en 800 × 66 (mínimo = máximo) | [E] `FUN_1006af3b0` |
| Capture Tray | mínimo 400 × 320, máximo 10000 × 320. La altura queda fija en 320. | [E] `FUN_1006beec0` |
| Pin flotante | mínimo 150 × 100, máximo 1600 × 1200, mantiene la relación de aspecto, radio de esquina 16 | [E] `FUN_1006d4f24` |
| Panel flotante (`FUN_1006bcd70`) [I: vista previa de scroll o indicador] | mínimo 300 × 60 | [E] |
| Alerta de upgrade a Pro | 440 × 580 [I: orden ancho × alto] | [E] `FUN_1006ab94c` |
| Recuperación tras cierre inesperado | 350 × 460 [I: orden], radio 10 | [E] `FUN_100c6137c` |
| Ventana de toasts | 500 × 450 [I] | [E] `FUN_1005f2338` |
| Feedback | 400 de ancho, radio 12 | [E] `FUN_1001607d4` |
| Ventanas del onboarding o coach mark | 280 de ancho y relación de aspecto 1.6555 | [E] `FUN_100ef645c`, `FUN_100ef74cc` |
| Nivel de ventana | kinds 2–5: overlay (1000 o 1001); grabación: nivel `CGWindowLevelForKey(9)+1`; dashboard y editor: normal | [E] `FUN_1006af3b0` |

**No recuperado:** el tamaño de la tarjeta de Quick Access (`cardWidth`, `cardHeight`, `horizontalSpacing`), los popovers de color o selección, y la burbuja de cámara.

---

## 6. Modelos de IA local

### 6.1 Catálogo ([E] `FUN_100340c98`, `FUN_100340db8`, `FUN_100340ed8`, `FUN_100341000`, `FUN_10033d584`, `FUN_10033d3d8`)

| id interno | Repo de Hugging Face | Nombre | Tamaño de descarga | Puntajes (velocidad, calidad) [I] | Nivel de demanda [I] | Texto "Requires at least N GB RAM" |
|---|---|---|---|---|---|---|
| qwen3-vl-4b | lmstudio-community/Qwen3-VL-4B-Instruct-MLX-4bit | Qwen3-VL 4B Instruct MLX 4-bit | 3.11 GB | 1, 4 | 2 | 0 (no muestra requisito) |
| qwen3-vl-2b | mlx-community/Qwen3-VL-2B-Instruct-4bit | Qwen3-VL 2B Instruct MLX 4-bit | 1.78 GB | 4, 3 | 1 | 12 |
| lfm25-vl-1.6b | mlx-community/LFM2.5-VL-1.6B-4bit | Liquid LFM2.5-VL 1.6B | ≈1.50 GB | 4, 2 | 0 | 16 |
| internvl35-1b | mlx-community/InternVL3_5-1B-4bit | InternVL 3.5 1B | ≈1.10 GB | 4, 2 | 0 | 8 |

- **[E]** Los valores de "Requires at least" salen literalmente del código (`FUN_10033d3d8`): lfm → 16, internvl → 8, qwen-2b → 12 y el resto → 0.
- **[I]** El 16 de LFM parece un umbral conservador más que un mínimo técnico.
- **[E]** Licencias: 0 / 0 / 2 / 1. **[I]** Qwen = Apache, LFM = "LFM Open License", InternVL = MIT.

### 6.2 Heurística de "Recommended for your system" ([E] `FUN_1003453f8`, datos de `FUN_100344c9c` y `FUN_1003452d4`)

Entradas:

- **[E]** Si es arm64, por `sysctl hw.optional.arm64`.
- **[E]** `NSProcessInfo.physicalMemory`.
- **[E]** La generación del chip, que se extrae de `machdep.cpu.brand_string` ("Apple M<N>"), y un flag de "no se pudo determinar".

| Condición | Resultado |
|---|---|
| No es Apple Silicon | Sin modelo local (banner "Local AI isn't available on Intel Macs yet") |
| RAM < 8 GiB | Sin recomendación |
| 8 ≤ RAM < 12 GiB | InternVL 3.5 1B |
| 12 ≤ RAM < 16 GiB | Qwen3-VL 2B |
| RAM ≥ 16 GiB y chip M1–M3 (o generación desconocida) | InternVL 3.5 1B |
| RAM ≥ 16 GiB y chip M4 o posterior | Qwen3-VL 2B |

- **[E]** Nunca recomienda el 4B ni el LFM.
- **[E]** `physicalMemoryBucketMiB` solo aparece como propiedad de analítica y del XPC. No participa en la elección.
- **[E]** Hay un chequeo aparte (`FUN_1003c9e60`): macOS 26 o superior, RAM ≥ 16 GiB y GPU Metal con `supportsFamily(1007)`. **[I]** Habilita alguna ruta acelerada.

---

## 7. Etiquetas que habían salido corruptas

| Recuperado antes | Texto real | Evidencia |
|---|---|---|
| "Quick Ac…review" | Son dos títulos de ventana distintos: "Quick Access" y "Scroll Capture Preview". Los otros títulos son "Capture Overlay", "Name Capture", "Capture Tray", "Recording", "Camera Preview" y "Pinned Capture". | [E] `FUN_1006a0770` |
| "Esc to …capture" | Dos textos alternos del selector de ventana: "Esc to exit" (con "Move to a window") y "Tap to capture" (cuando el cursor está sobre una ventana) | [E] `FUN_1007678c4` |
| "yt-bann…" | "yt-banner" (id del preset de YouTube Banner) | [E] `FUN_10027db5c` |
| "New Capter", "Capture w", "Capture l" | Artefactos del decodificador. Los textos reales son "New Capture", "Capture Window" y "Capture Tray". | [E] |

---

## Lo que quedó sin resolver

1. El valor inicial de los sliders de Appearance (padding, radius, shadow, blur, noise), del zoom de Motion Effects, de la escala y la perspectiva. Viven en el estado por defecto del documento, que no se localizó.
2. El defecto de los enums `appTheme`, `historyRetentionPeriod`, `quickAccessDismissDelay`, `captureTrayFilter`, `timerDuration` y `motionExport.*`.
3. Rangos que faltan: pixelación, opacidad del spotlight, tamaño de texto o contador, volumen, velocidad de segmento, perspectiva y rotación 3D, y el zoom de Motion Effects (solo se sabe que el máximo es 400).
4. El orden visual de los botones de la tarjeta de Quick Access y de la barra superior del editor. Las agrupaciones y separadores exactos del menú se dedujeron por dirección, no por el árbol de vistas.
5. El tamaño de la tarjeta de Quick Access, de los popovers y de la burbuja de cámara. También el orden ancho × alto en las alertas.
6. La dirección y el ángulo de los gradientes del fondo.
7. A qué acción corresponde el ⇧⌘R de la migración v2. Cómo maneja `EditorKeyboardManager` las letras sueltas: si usa ⌘ y qué hace con Delete o las flechas.
