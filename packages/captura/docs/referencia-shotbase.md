# Shotbase 1.5.0 (build 15): features and UI inventory

Static analysis only. Nothing was executed. Target: `Shotbase.app` (bundle id `com.shotbase.app`, macOS 14.0 or later, built with Xcode 27 / macOS 27 SDK, native Swift/SwiftUI + AppKit).

**How to read this:** **[E]** means direct evidence (a string, symbol, plist key, or asset found in the binary). **[I]** means an inference from naming or clustering. Labels in "quotes" are verbatim English UI strings from the binary. The app ships no `.lproj`, `.strings` or `.xcstrings` files, so the UI is English only and the strings are hardcoded. [E]

**Sources:**
- `__TEXT,__cstring` of the arm64 slice. This holds strings of 16 bytes or more, in source order.
- Swift small-string immediates (15 bytes or less), recovered from arm64 `movz`/`movk` pairs. Some come out partly garbled, for example "Quick Acreview". Those are flagged where it matters.
- `__swift5_reflstr`, which holds the property and enum-case names.
- Swift type-descriptor names and Obj-C class names.
- `Info.plist`, `Assets.car` names, the `*.primitives.json` and `tokens.json` design tokens, the sound files, and `Model-Integrations.txt`.

---

## 0. Architecture at a glance

| Item | Details |
|---|---|
| App type | Dock app with a menu bar extra (`MenuBarExtraContent`, `MenuBarIcon` asset, setting `showRecentInMenuBar`) [E]. `LSUIElement` is absent, so it is a regular app [E]. |
| Window/module system | `WindowManager` + `BaseWindowModule` subclasses. Module kinds: `dashboard, onboarding, captureOverlay, captureNamePromptOverlay, quickAccessOverlay, captureTray, editor, recordingOverlay, scrollCapturePreview, cameraPreview, pinnedCapture` [E]. Window titles: "Shotbase - Dashboard", "Shotbase - Editor", "Welcome to Shotbase", "Scroll Capture Preview" [E]. |
| Central state | `AppState` (ObservableObject) [E]. Services: `CaptureCoordinator, CountdownCoordinator, HotkeyManager, StorageService, CaptureSearchService, CaptureOCRIndexingService, CaptureAIMetadataService, TrayActivityService, ToastManager, SharedCaptureService, SoftwareUpdateController (Sparkle), ChangelogService, AppSoundService, AnalyticsService (PostHog)` [E] |
| Document type | `.shotbase` package (`com.shotbase.project`, conforms to `com.apple.package`) holding `original.png`/`original.mp4`, `thumbnail.png`/`thumbnail.mp4`, `metadata.json`, `camera.mp4`, `microphone.m4a`, `system.m4a`, `motion.mp4`, `index.json` [E]. Opens `public.image` and `public.movie` as Alternate editor [E]. |
| URL scheme | `shotbase://` (`shotbase://auth`, auth callback) [E] |
| Backend | Clerk (auth, publishable key `clerk.shotbase.com`), Convex (`abundant-bear-81.convex.cloud`), web app `https://app.shotbase.com`, PostHog EU, Sparkle feed `updates.shotbase.com/appcast.xml` (hourly check, signed feed) [E] |
| Local AI | XPC service `ShotbaseAIAnnotationService.xpc`, running MLX vision-language models [E] |
| Third-party | Sparkle, PostHog (+PLCrashReporter), Clerk SDK, swift-transformers/Hub, mlx-swift, swift-crypto [E]. Web capture rendering is done by ScreenshotOne (`ScreenshotOneWebCaptureService`, `ScreenshotOneDownloadClient`), signed through Convex (`ConvexWebCaptureAPI`) [E]. |
| Persistence | UserDefaults keys prefixed `Shotbase.` (see §17). `CaptureLibraryIndex`, default folder "Shotbase Captures" (user-changeable, security-scoped bookmark) [E] |

---

## 1. Capture overlay (the main capture toolbar)

**What it does:** this is the one HUD used for every capture. You pick a mode (Screenshot, Record, Webpage, and Text through the menu/hotkey) and a method (Display, Window, Area), toggle modifiers, then capture.

**Types [E]:**
- Modules: `CaptureOverlayModule`, `CaptureOverlayPanel`, `CaptureOverlayView`, `CaptureToolbar`, `PerDisplayOverlay`, `OverlayContainerView`
- Mode/method controls: `CaptureOverlayTabButton`, `CaptureOverlaySelectionModeButton`
- Selection overlays: `AreaSelectionOverlayContent`, `WindowSelectionOverlayContent`, `DisplaySelectionOverlayContent`, `TextCaptureOverlayContent`, `TextCaptureInstructionsView`, `TimerCountdownOverlayContent`
- Panels: `CountdownPanel`, `CountdownWindow`, `KeyAcceptingOverlayWindow`, `FrozenScreenSnapshotStore`
- Capture methods: `AreaCaptureMethod`, `WindowCaptureMethod`, `DisplayCaptureMethod`, `TextCaptureMethod`, `WebpageCaptureMethod`

**Modes and methods [E]:**
- Modes: `screenshot | record | webpage`. Text capture is a separate method (`textCaptureMethod`).
- Methods: `display | window | area`.

**Modifiers (toolbar toggles) [E]:**
- `scroll` (scrolling capture)
- `timer`: "3 Seconds" / "5 seconds" / "10 Seconds" (`threeSeconds/fiveSeconds/tenSeconds`, plus `none`)
- `config` (a settings popover)
- When recording: `camera`, `microphone`, `audio`
- Tokens: `capture overlay/active modifier/*`, including a `timer-badge`.

**Record settings popover [E]:**
- Quality: "High Quality" / "Medium Quality" (`high | standard`)
- Frame rate: "30 FPS" (`30fps | 60fps`)
- Audio: "All audio" / "Selected apps", plus an app picker ("Apps: ", "selected apps (")
- `hideDesktopIcons`, `showCursor`
- Camera and mic device pickers with a live level meter (`MicrophoneMeterState`, `audioLevelSmoothed`)

**Area selection [E]:**
- Instructions: "Drag to draw area", "Move to a display", "Tap to capture display", "Move to a window", "Tap a window to select area", "No windows found", "Drag to select text area", "Esc to exit"
- Aspect ratio lock: `custom, 16:9, 4:3, 1:1, 3:4, 9:16`, with editable width and height fields and a "Minimum size" hint
- Resize anchors on 8 edges and corners
- "Capture previous area" (`previousAreaCaptureSelection`)
- Setting "Capture after drawing area" (capture on mouse release)

**Freeze screen [E]:** "Freeze screen" ("Momentarily pause the screen to make capturing easier."). Key: `freezeScreenDuringScreenshotSelection`.

**Webpage mode [E]:**
- URL field: "Enter URL...", "Search or enter URL"
- Device presets: "Desktop (1920×1080)", "Tablet (768×1024)", "Mobile (375×812)", "Custom", "iPhone 17 / 17 Pro", "iPhone 17 Pro Max", "MacBook Pro 14”", "MacBook Pro 16”"
- Toggles: "Dark mode", "Chat widgets", "Cookie banners" (block), `fullPage` vs viewport
- Image format: `JPEG | WebP` (plus PNG)
- Errors: "Invalid webpage URL", "Webpage is too large", "Try a viewport capture or a shorter page.", "Too many web captures", "Web capture requires Pro"
- Breakpoint and configuration menus: `WebpageBreakpointMenuContent`, `WebpageConfigurationMenuContent`

**Text capture (OCR) [E]:** "Capture Text", which uses Apple Vision. Results: "Text captured", "No text found in selected area", "Text Recognition Failed", "Paste it wherever you like".

**Sounds:** a screenshot sound rotates between 3 files, and a countdown tick plays during the timer [E] (§16).

**Escape:** global and local escape monitors cancel any overlay [E].

---

## 2. Screen recording

**Types [E]:**
- Session and capture: `RecordingSession`, `RecordingCaptureController` (ScreenCaptureKit, "requires macOS 12.3"), `RecordingStreamConfiguration`, `RecordingContentFilter`
- Writers and encoding: `RecordingEncoder`, `CameraTrackWriter`
- Microphone: `RecordingMicrophoneController`, `RecordingMicrophoneContinuityMonitor`
- Camera: `RecordingCameraController`
- Post-processing: `RecordingPostProcessor`
- UI: `RecordingOverlayModule`, `RecordingOverlayContent`, `RecordingIndicatorOverlay`, `RecordingIndicatorWindow`, `RecordingIndicatorView`, `PauseInstructionView`, `PauseInstructionWindow`

**Separate tracks (each kept for later editing) [E]:** screen video, cursor track (cursor position and kind, so the editor can re-render the cursor), camera (`camera.mp4`), microphone (`microphone.m4a`), and system audio (`system.m4a`, optionally per app).

**Recording controls [E]:** `onStop, onPause, onResume, onRestart, onCancel`, with "Stop Recording" and "Stop & Save".

**Confirmation dialogs [E]:**
- "Cancel Recording": "Are you sure you want to cancel? The recording will be deleted and cannot be recovered." Buttons "Don't Cancel" / "Cancel".
- "Restart Recording": "…This cannot be undone." Button "Don't Restart".
- "Stop current recording?": shown when you start a new capture while recording, with "Keep Recording".

**Microphone continuity [E]:**
- "Microphone Disconnected": "…stop and save the recording?" Buttons "Switch & Continue" / "Restart & Continue".
- "Continue without microphone?"
- "Recording Stopped": "Shotbase could not find a built-in microphone…".

**Permissions [E]:** "Camera Access Required", "Microphone Access Required" (each with an "Open System Settings" button).

**Camera preview bubble [E]:** `CameraPreviewModule`, `CameraPreviewView`, `CameraPIPNSView`. Position and display are persisted (`cameraPreviewPosition`, `cameraPreviewDisplayID`, `showCameraPreview`).

**Automatic zoom [E]:** clicks generate zoom segments. Setting "Create zooms automatically" ("Generate zoomed-in highlights for clicks in your recording."). Editor action "Restore all click zooms".

**Recording-time options [E]:**
- "Capture at full resolution" (`recordingCaptureQuality`)
- "Start recording area on mouse release" (`startRecordingAreaOnMouseRelease`)
- AI annotation can pause while recording: "AI annotations paused while recording".

---

## 3. Scrolling capture

**Types [E]:** `ScrollCaptureManager`, `ScrollCaptureAutomation` (synthetic scroll via CGEvent or Accessibility), `ScrollStitching*` (Vision-based offset matching, vertical and horizontal compositors, chrome restorer for sticky headers), `ScrollCapturePreviewModule`/`View`, `ScrollAutoButtonWindow`.

**UI [E]:**
- Auto-scroll direction buttons (vertical and horizontal) or manual scrolling.
- Hints: "Choose a direction for auto-scroll or scroll manually", "Scroll a little slower so frames can be captured", "Scroll back slowly until capture resumes", "Move your cursor over a scrollable area", "Move mouse to selection to scroll"
- Error: "Couldn’t start scroll capture".
- A live stitched preview window titled "Scroll Capture Preview".

---

## 4. Post-capture surfaces

### 4.1 Quick Access overlay (floating card stack)

**Types [E]:** `QuickAccessModule`, `QuickAccessOverlayView`, `QuickAccessButton`, `QuickAccessIconButton`, `CaptureCardView`, `AnimatedSnapshotView`, `ImageDragSourceView`, `AppDragSourceView`, `VideoDragUnavailablePopover`.

**Layout [E]:** states `expanded | stacked | collapsed`. A card shows a hover overlay, a video duration badge and a processing overlay. Cards can be dragged out to other apps, and are dismissed by swipe or scroll.

**Card actions [E]:**
- Copy ("Capture copied", "Copied to Clipboard")
- Save ("Save", "Saved to Base")
- Edit ("Open in Editor")
- Pin
- Share link ("Copy Share Link")
- Delete (with confirm)
- "Restore to Tray"
- "View in Base"

**Video drag [E]:** "Videos can’t be dragged". "Use Copy instead. Shotbase needs to render the video before it can be shared."

**Settings [E]:**
- "Display Quick Access after capture" (separate keys for screenshot, recording and web capture)
- "Automatically dismiss Quick Access overlay" (`quickAccessDismissDelay`: never, 3s, 5s, 10s)

**Hotkeys [E]:** `closeHoveredHotKey` and `openHoveredHotKey` act on the hovered card. The default keys are a gap.

### 4.2 Capture name prompt

`CaptureNamePromptOverlayModule`, `CaptureNamePromptInputPanel`, `CaptureNamePromptDimPanel` [E].
- Prompt: "Enter a name or press Escape to skip."
- Setting: "Ask for file name after every capture".
- Validation: "Capture name can't be empty".

### 4.3 Capture Tray (recent history panel)

**Types [E]:** `CaptureTrayModule`, `CaptureTrayPanel`, `CaptureTrayView`, `AnimatedCaptureTrayView`, `TrayActivityService`.

**Contents [E]:**
- A filter row (`captureTrayFilter`: screenshots, recordings and others) and a search field.
- Empty states: "Nothing in here", "All recent captures will show here".

**Actions [E]:**
- "Clear History" ("You can't undo this action.", toast "Tray history cleared")
- Undo-remove
- "Remove from tray"

**Retention setting [E]:** "Keep recent captures for" (`historyRetentionPeriod`: never / 1 day / 3 days / 1 week / "1 Month" / forever).

**Opened from [E]:** the menu, hotkey `captureTray` ("Open Capture Tray"), or escape-to-close.

### 4.4 Pinned capture (always-on-top floating image or video)

**Types [E]:** `PinnedCaptureModule`, `PinnedCapturePanel`, `PinnedCaptureContent`, `PinnedVideoContent`, `PinnedVideoTransportControls` (back 15 s `gobackward.15`, play/pause, forward 15 s), `PinnedVideoProgressBar`.

**Controls [E]:** pinch to zoom, opacity, lock (click-through) (`zoom, opacity, isLocked`). Setting: "Pin to screen after capture".

---

## 5. Editor (static image and "Motion" video)

**Window [E]:** `EditorWindow` ("Shotbase - Editor"), `EditorModule`, `EditorView`, `EditorViewModel`, `CanvasViewModel`, `NativeCanvasView`, `MotionCanvasView`, `EditorCommandCenter`, `EditorKeyboardManager`, `EditorUndoManager`. Several editors can be open at once (`openEditorItems`). Empty state: "No Item Selected", "Open an item from Quick Access or Dashboard to start editing".

**Top bar (`EditorTopbar`) [E]:**
- Editable file name (`toolbarTitleFocused`); the AI title shows a shimmer while it generates.
- Mode switcher: "Static" / "Motion" (`StaticModeToolbar`, `MotionModeToolbar`).
- Buttons: Close, Save / "Save and Exit", Export, "Show in Finder", "Open in Base", Delete, Crop.
- Share menu: "Create Share Link", "Open shared page", "Copy share link", "Show in Shared", "Update Shared Version", "Stop sharing".
- Done button: copies to the clipboard if the "Copy … after editing" setting is on.

**Editor commands (menu bar) [E]:** `saveAndExit, showInFinder, deleteCapture, undo, redo, copy, paste, deleteSelection, duplicate, requestMode, selectPanelTab, export, exportCurrentFrame, copyCurrentFrameToClipboard, zoomIn, zoomOut, zoomToActualSize, zoomToFit, toggleLoopPlayback`.

Menu labels: "Copy annotation", "Paste annotation", "Delete annotation", "Copy effects", "Paste effects", "Delete segment", "Duplicate", "Select All", "Motion Mode", "Loop Playback", "Export...", "Export Current Frame as Image...", "Copy Current Frame to Clipboard" [E].

**Mode transition (Static to Motion) [E]:** an animated sweep or shimmer (`ModeTransitionCoordinator`, `TransitionSnapshotLayerView`, `GhostRunwayView`). Warning dialogs:
- "Motion Effects Will Be Cleared"
- "Transformations and Annotations Will Be Applied"
- "Transformations Will Be Applied"
- "Annotations Will Be Applied"

**Unsaved changes [E]:** "Do you want to save changes to the capture before closing?", with "Don't Save". On quit: "Save changes before quitting Shotbase?" with "Save All" / "Quit Without Saving".

### 5.1 Annotation tools (Static mode)

**Tool enum [E]:** `select, shape, text, pixelate, spotlight, counter, draw, marker`, plus `image` (import an image or drop it onto the canvas). Annotation types: `rectangle, circle, line, arrow, pixelate, spotlight, counter, image, draw, marker, text` [E].

| Tool | Options (enum values / labels) | Persisted default keys |
|---|---|---|
| Shapes ("Shapes") | Square / circle: fill `transparent / noFill / fill`, border width, border style `solid / dashed / none`, border color. Line: color, stroke. Arrow: type `standard / curved / doubleEnded` (curve control point), color, stroke. Last-used shape is remembered. | `Shotbase.shapeTool.{square,circle,line,arrow}.*`, `shapeTool.lastSelectedType` |
| Text ("Add text") | Font style `simple / mono / scribbled / rounded / custom` (fonts seen: Chalkboard SE, Times New Roman). Text style `standard / pill / fill / border`. Size presets `small / medium / large` + numeric input. Alignment `left / center / right`. Color. | `textTool.{alignment,colorHex,fontSize,fontStyle,textStyle,hasManuallySetColor}` |
| Pixelate ("Pixelate") | Pixelation level slider | `pixelateTool.pixelationLevel` |
| Spotlight ("Spotlight") | Dim opacity slider | `spotlightTool.opacity` |
| Counter ("Count") | Type `numbers / letters`, starting index ("Starting value"), size presets + input, background color, up/down stepper | `counterTool.{counterType,fontSize,startingIndex,backgroundColorHex}` |
| Draw (pencil) | Stroke `thick / regular / thin`, color | `drawTool.{strokeColorHex,strokeWidth}` |
| Marker (highlighter) | Stroke width, color | `markerTool.*` |

**Color palette [E]:** `black, grey, orange, yellow, green, teal, blue, purple, pink, white`, plus `light*` variants of each, plus `custom` (HSB picker with a hex field). Types: `AnnotationColorPickerContent`, `ToolbarCustomColorPicker`, `ColorPickerPresetGrid`, `HexColorPresetGrid`.

**Contextual control menu [E]:** a floating per-annotation menu (`AnnotationControlMenu`) with secondary tabs. Types include `AnnotationArrowTypePickerContent`, `AnnotationBorderPickerContent`, `AnnotationFontSizePickerContent`, `AnnotationFontStylePickerContent`, `AnnotationTextStylePickerContent`, `AnnotationTextAlignmentPickerContent`, `AnnotationCounterTypePickerContent`, `AnnotationCounterSizePickerContent`, `AnnotationStrokeWidthPickerContent`.

**Canvas interaction [E]:**
- Transform handles, multi-select / marquee, center-snap guides, z-order.
- ⌘-scroll and pinch to zoom.
- Custom cursors from assets (pencil, highlighter, cut, zoom).
- Drop images onto the canvas: "Choose Image to Import".

### 5.2 Crop, rotate, flip

`CropEditorView`, `CropOverlayView`, `CropCanvasView`, `CropState` [E].
- Aspect ratio lock, width and height fields, 8 handles, snap guides.
- Hint: "You can disable grid snapping by holding the command (cmd) key while you drag."
- Minimum size: "Capture too small. Must be at least 160 by 160 pixel".
- Rotate ("Rotate", `rotate.left/right.fill`) and flip horizontal.

### 5.3 Right inspector panel: tabs and sections

**Tab rail (`SharedEditorPanel`, `SharedPanelTab`) [E]:** `orientation, appearance, overlays, frame, cursor, camera, audio, motionDebug, textEffects`. Video-only tabs: cursor, camera and audio. Collapsible sections (`PanelSection`, `SubPanelSection`) have staggered entrance animations.

| Panel | Controls (verbatim labels / fields) |
|---|---|
| **Appearance** (`AppearancePanelContent`) | **Background**: "Color" / "Gradient" (presets + 2 custom colors) / "Image" ("Choose Background Image", upload) / "Wallpapers" (55 built-in, see §15) / none. Plus "Blur" and "Noise". **"Padding"**. **Border**: "Radius" (per-corner option `RadiusOptionButton`), "Thickness", color. **Shadow**: blur, opacity, position. **"Browser"** frame: `none, arcLight, arcDark, safariLight, safariDark, chromeLight, chromeDark, diaLight, diaDark`, with URL text, tab title and scale. Note: "Border radius settings will be disabled if a browser effect is used." |
| **Orientation** (`OrientationPanelContent`) | Scale, anchor point (`GridPositionPicker`, 3×3), position X/Y, 3D rotation X/Y/Z ("Rotate", `rotate.3d`), "Perspective" intensity, "Movement" (`move.3d`) |
| **Overlays** (`OverlaysPanelContent`) | **"Watermark"**: upload ("Upload a watermark to save it for quick use", "Choose Watermark Image"), a saved-watermark list (`SavedWatermarksStore`, `WatermarkCard`), size, "Inset", position. **"Scene Shadows"**: 14 presets (`Shadow-01…14`), placement "Overlay" / "Underlay", "Opacity". "Nothing saved" empty state. |
| **Frame** (`FramePanelContent`, `FramePresetButton`) | Canvas ratio presets: "Standard", "Square", "Classic", Instagram post / portrait / story, X post / "Wide Post" / "Cover", YouTube banner / thumbnail / video, with dimensions shown (`showsDimensions`) |
| **Cursor** (`CursorPanelContent`, video) | "Show cursor", size, rotation, "Always use pointer cursor" ("Don't change cursor, even if selecting text, etc."), skin `system / pointer / circle / wedge / customImage`, smoothing on/off with spring tension, friction and mass (labelled "Snappiness" / "Weight" [I]), tilt amount. A live preview (`CursorMovementPreviewView`). |
| **Camera** (`CameraPanelContent`, video) | "Show camera", "Mirror", "Shape" (`auto / square / wide / tall`), size, "Roundness", position, "Shrink during zoom" + "Shrink size" |
| **Audio** (`AudioPanelContent`, video) | Microphone and system-audio mute toggles, "Volume", "Microphone input", "System sound" |
| **Text effects** (`TextEffectsPanelContent`, video) | Preset `none, typewriter, slideFromLeft, slideFromRight, slideTop, slideBottom` ("Animate Text", "Slide from right", …). Scope `character / word / line` ("Letters", "Words"). Live previews (`TextEffectPresetPreview`, `TextEffectScopePreview`). |
| **Motion effects** (`MotionEffectsPanelContent`) | Zoom mode `auto / manual`, "Zoom" amount, anchor X/Y, position, rotation X/Y/Z, "Presets". "Advanced Zoom": "Zoom Amount", "Zoom Cap". **"Motion Blur"**: enabled, cursor strength, zoom strength, capture-movement strength, "Shutter" angle, "Trail Frames", "Trail Opacity". |
| **Motion debug** (dev) | `MotionTransformDebugPanelContent`, "FPS counter", "Viewport overlay", "Camera overlay" |

### 5.4 Motion (video) timeline

**Types [E]:** `TimelineView`, `PlayheadView` (with a "crouch" animation), `ShadowPlayheadView`, `CutPlayheadView` (cut mode), `TimelineSnapGuideView`, `TimelineTimeMarkersView`, `WaveformOverlay`, `WaveformCache`, `MotionPlaybackClockView`.

**Tracks [E]:** `video` (clip segments with thumbnails), `motion` (zoom/effect segments), `text` (text effect segments), and the mic and system audio waveforms.

**Clip segment operations [E]:**
- "Split at current time", "Merge with previous", "Merge with next", "Delete segment", "Clear trims"
- Trim leading and trailing edges, restore runway
- Per-segment speed ("0.75x" and others) and volume
- Toggle cursor visibility per segment

**Motion-effect track [E]:**
- "Click or drag to add motion effects"
- "Disable all effects" / "Enable all effects" / "Delete all effects"
- "Restore all click zooms" (confirm "Restore original click zooms?")
- "Copy effects" / "Paste effects" ("Motion effects copied/pasted")

**Text track [E]:** "Click or drag to add text", plus copy/paste text effects.

**Timeline zoom [E]:** "Zoom in" / "Zoom out" slider with snap points.

**Playback [E]:** loop, current time copy ("Current time copied", "End time copied").

**Preview quality [E]:**
- "Preview mode": `sharp` "Renders the editor preview with extra detail…", `balanced` "…full resolution…", `fast` "…half resolution…"
- "Low power mode": "Caps live playback at 30 FPS and lowers preview resolution. Exports are unaffected."
- Keys: `editor.motionPreviewQuality`, `editor.motionPreviewLowPower`

Rendering uses Metal (`MotionTile.metallib`, `MotionImageKernels.metallib`) [E].

### 5.5 Export

**Types [E:** `MotionExportView`, `MotionExportFlowOverlay`, `MotionExportOverlayPanel`, `MotionExportService`, `CanvasExportRenderer`.

**Destination tabs [E]:** `file | clipboard | shareLink` ("Export Capture", "Copy to Clipboard", "Create Share Link").

**Video options [E]:**
- "Format": MP4 or GIF ("Save GIF…", "Failed to create GIF destination")
- "Frame rate": 10, 20, 24, 25, 30, 50 or 60 fps
- "Quality": high / medium / auto
- "Resolution": 720p / 1080p / 1440p
- Upscaling and source-fps limit flags
- Selections persist (`motionExport.{format,frameRate,quality,resolution,selectedTab}`)

**Progress UI [E]:** "Exporting video", "Stop export" ("Are you sure you want to stop the video export?", "Don't Stop"), then "Capture exported" / "Your capture is ready to share".

**Static export [E]:** default format (`defaultScreenshotFormat`), save panel (`SavePanelCoordinator`), "Export frame as...", "Copy frame to clipboard".

**Static to video [E]:** `StaticToVideoService` turns a still into a video for motion effects (`selectedStaticDuration`).

### 5.6 Crash recovery

`EditorRecoveryCoordinator`, `EditorRecoveryWindowController`, `EditorRecoveryPanel`/`View` [E].
- Title: "Shotbase closed unexpectedly".
- Body: "Shotbase found unsaved editor changes. Recover them or discard them to continue."
- Buttons: Recover / "Discard" ("Discard unsaved changes?").
- Asset `crashRecoveryIcon`.

---

## 6. Dashboard ("Base", the library window)

**Window [E]:** "Shotbase - Dashboard", `DashboardModule`, `DashboardWindow`, `DashboardView`, `DashboardTopBar`, `DashboardSidebarButton`, `DashboardContent`. The menu calls it "Open Base".

**Sidebar tabs [E]:** `recent, screenshots, screenRecordings, reminders, notes, shared`, plus folders and settings. Labels: "Recent", "Screenshots", "Recordings", "Shared", "Notes", "Reminder", "All captures", "Folders".

**Folders [E]:**
- "Create folder", "Folder name" (with a color picker), "Edit folder", "Delete folder" ("Do you want to delete this folder? Your captures will not be deleted."), "Move to folder", "Remove from folder"
- Empty state: "No folders yet"
- Key: `Shotbase.dashboardFolders`

**Capture grid [E]:**
- `DashboardCaptureCard` with badges for video duration, reminder and shared updates.
- Video thumbnails autoplay on hover.
- Filter chips: `dashboardCaptureTypeFilter`, `dashboardPropertyFilters`, `DashboardChip`.

**Card action menu (`DashboardCaptureActionMenuContent`) [E]:**
- Select, "Move to folder", "Add reminder", Copy to clipboard, Export, Edit, "AI annotation" ("Regenerate all", "Regenerate title", "Regenerate summary", "Regenerate tags"), "Open in Base", "Duplicate", "Open in Finder", Share, Delete.
- Delete confirmation variants: "Delete capture only" / "Delete and stop sharing" / "Delete and stop current share".

**Bulk selection [E]:** `DashboardBulkActionBar`. Prompts: "Delete selected captures?", "Stop sharing selected captures?", "Delete captures only".

**Capture detail overlay (`DashboardCaptureDetailOverlay`) [E]:**
- Large preview; scrollable for long captures (`DashboardScrollableCapturePreview`).
- Editable name, AI summary with a shimmer, "Notes" ("Add a note..."), tags.
- Tags (`DashboardCaptureTagsSection`): user tag chips plus system/AI tag chips; "Add tag", "Remove tag".
- Folder chip, reminder chip, "Source: " (app, URL, page type), shared section with view count ("1 view").

**Reminders [E]:**
- Date picker and time picker (`DatePicker`, `TimePicker`), "Add reminder", "Remind you today".
- Notification: "Time to revisit this capture."
- Settings: "Enable reminder notifications", "Reminder Time" (`reminderTriggerTime`).

**Search [E]:**
- Overlay with "Keyboard shortcut Command K" (⌘K), `DashboardSearchOverlay`, `DashboardSearchResultRow`.
- Placeholders: "Search your captures", "Type a title, tag, summary, or source keyword", "Search capture content, keywords and more...".
- Empty: "No results found", "Try using a different keyword".
- Engine: `CaptureSearchService` (token and prefix index over title, AI summary, tags, source, browser URL, OCR text).

**Shared tab [E]:** `DashboardSharedView`, `DashboardSharedCaptureRow`. Empty state: "No shared captures", "Captures you publish will appear here".

**What's New / changelog [E]:**
- `DashboardChangelogCard`, `DashboardChangelogOverlay`, `ChangelogBlocksView` (rich blocks: paragraph, heading, list, bold, italic, code, links).
- Example copy: "Smaller, faster, smoother — A lighter Shotbase with refinements throughout the editor."
- Buttons: "View full changelog", "Close What’s New".

**Other cards [E]:** an update button (`DashboardUpdateButton`, "Update Shotbase to version …") and an upgrade card (`DashboardUpgradeCard`, §12).

**Import [E]:** drag in or open images, videos and `.shotbase` files. Messages: "Captures imported", "Shotbase can open images, videos, and .shotbase captures.", plus "External Image Drafts".

---

## 7. Settings (inside the Dashboard)

**Tabs [E]** (`DashboardSettingsTab`): `general, captures, intelligence, captureTray, shortcuts, account, about`.

### General (`DashboardSettingsGeneralContent`) [E]

- Header: "Manage how Shotbase behaves on your system, including startup, reminders, and sound."
- **"Permissions & default tool"**: "Check the system access Shotbase needs and choose which app handles macOS screenshot shortcuts."
  - Rows: Screen Recording ("Required to take screenshots and record your screen."), Accessibility ("Required to trigger captures with global keyboard shortcuts."), App Management, Login Items.
  - Status badges: "Granted", "Restart needed", "Partially enabled". "Restart Shotbase" button.
- **"Default Screenshot Tool"** card (`DefaultScreenshotToolSettingsCard`): "Native Screenshot Tool" vs Shotbase, "Open Keyboard Settings", "Restore native screenshot shortcuts?" → "Restore shortcuts".
- "Start Shotbase at login": "Automatically launch Shotbase when you boot up your computer."
- "Enable reminder notifications" + "Reminder Time": "Choose what time of day Shopbase should send your reminder notification." (sic)
- "Enable sounds": "Play sounds for things like countdown, capture and more."
- "Automatically download and install updates", "Check for updates".
- **"Theme"**: "Choose the theme you prefer to customise Shotbase." Cards `system / light / dark` (assets `system-theme-card`, `light-mode-theme-card`, `dark-mode-theme-card`).

### Captures (`DashboardSettingsCapturesContent`) [E]

- **Screenshots** ("Customize how screenshots are captured, saved, edited, and more."):
  - Capture at full resolution
  - Freeze screen
  - Capture after drawing area
  - Open in editor after capture
  - Copy to clipboard after capture
  - Display Quick Access after capture
  - Copy to clipboard after editing
  - Pin to screen after capture
- **Recordings** ("Set up how Shotbase handles recordings, from saving and zooming to editing and sharing."):
  - Capture at full resolution
  - Create zooms automatically
  - Open in editor after capture
  - Copy to clipboard after capture ("Render and copy the recording…")
  - Display Quick Access
  - Copy to clipboard after editing ("Export the edited recording as an MP4 and copy it when you click Done.")
- **"Web page captures"**: Display Quick Access, Open in editor, Copy to clipboard.
- **"Save options"**: "Save new captures & projects to" + "Change folder" ("Change capture folder?" warning), "Hide desktop icons", "Ask for file name after every capture", "Automatically dismiss Quick Access overlay" ("Dismiss after").

### Intelligence (`DashboardSettingsIntelligenceContent`) [E]

- "Generate AI metadata": "Create names, summaries, and tags for captures."
- "Pause AI annotations while recording".
- **"Auto re-annotation"**: "Regenerate titles", "Regenerate summaries", "Regenerate tags" after an editor save.
- **"Browser URL access"**: "Use active browser page details to improve website tags and metadata." A per-browser row (`BrowserURLAccessRow`) verifies Automation permission.
- **"Models"** list (§9): bar scores for Speed and Quality, plus "Demand" ("Lower means less CPU and memory strain."), "Recommended for your system". Actions: Download / "Stop download" / "Re-download" / "Cancel download", "Choose model folder" ("Download automatically or use an existing Hugging Face cache.").
- Intel Macs: "Local AI isn't available on Intel Macs yet." → "Join the Intel Waitlist" (`LocalAIUnsupportedBanner`).

### Capture Tray (`DashboardSettingsCaptureTrayContent`) [E]

"Tray history", "Keep recent captures for", "Clear history" ("Remove all items currently stored in your capture tray.").

### Shortcuts (`DashboardSettingsShortcutsContent`) [E]

- Sections:
  - **General**: "Set shortcuts for common actions like creating captures and opening the tray."
  - **Screenshots**: "Choose shortcuts for capturing areas, displays, or windows."
  - **"Screen recordings"**: "Manage shortcuts for starting, stopping, and resuming screen recordings."
- Recorder: `ShortcutRecorderPopover` / `ShortcutRecorderController`, with duplicate and invalid validation and key-cap rendering (`KeyboardShortcutKeyView`).
- Buttons: "Reset to default" ("Are you sure you want to reset the shortcuts in this section?"), "Shortcut added", "Shortcut removed".
- Hotkey actions (§14).

### Account (`DashboardAccountContent`) and subscription (`DashboardSubscriptionSection`)

See §12.

### About (`DashboardSettingsAboutContent`) [E]

- Version and build, "Shotbase updates" ("Keep Shotbase up to date…"), "Send feedback".
- "Links": "Visit website", "Twitter / X", "Open Instagram", "TikTok", "Threads", "Watch YouTube".
- "© Shotbase 2026. All Rights Reserved."

---

## 8. Sharing (cloud share links)

**Types [E]:** `SharedCaptureService`, `SharedCaptureRegistry`, `SharedCaptureTransfer` (single or multipart upload), `SharedCaptureArtifactBuilder` (H.264 MP4 + poster), `ConvexSharedCapturesAPI`.

**Flow and copy [E]:**
- Progress: "Creating share link" → "Share link copied" / "Link copied to clipboard, ready to share".
- Update: "Update shared capture?" ("This will update the currently shared capture with your local edits. The shared link will stay the same.").
- Switching type: "Your shared capture will switch to Static/Motion" ("Existing reactions will stay in Comments…"). This implies a web viewer with comments and reactions with timestamps/positions. The viewer is at app.shotbase.com [I].
- Stop sharing: "Stop sharing?" ("This removes the shared page and link. The capture will stay on this Mac.").
- Ownership conflict: "This capture is already shared by another account." → "Duplicate & Share".

**States [E]:** `unshared, pending, current, updateAvailable`, plus a view count. Errors include upload limit, offline, expired, revision conflict.

---

## 9. Local AI annotation ("Intelligence")

**What it does:** it generates a title, summary, tags and webpage `pageType` for each capture, on-device. It uses OCR (Apple Vision) plus a vision-language model, and runs in an XPC worker.

**Types [E]:** `CaptureAIMetadataService`, `CaptureAIAnnotationScheduler`, `MLXCaptureMetadataProvider`, `XPCMLXCaptureMetadataProvider`, `CaptureAIXPCWorkerTransport`, `AIModelDownloadController`, `CaptureOCRIndexingService`, `OCRService`.

**Models offered [E]:**

| Model | Source |
|---|---|
| Qwen3-VL 2B Instruct MLX 4-bit | mlx-community |
| Qwen3-VL 4B Instruct MLX 4-bit | lmstudio-community |
| Liquid LFM2.5-VL 1.6B | LFM Open License |
| InternVL3.5 1B | — |

- Model icons: `qwen-model-icon`, `liquiddark/light-model-icon`, `opengvlab-model-icon`.
- Quality descriptors: "Most detail in this list; may still make mistakes." … "Basic descriptions with limited detail."
- Annotation-time estimates: "5–10 seconds", "20+ seconds".
- RAM requirement: "Requires at least … GB RAM".

**Behaviour [E]:**
- Downloads from Hugging Face with resume ("Model Download Started/Complete/Queued").
- The model folder is configurable.
- Pauses while recording.
- Per-capture regenerate: "Tags Regenerating", "Summary regenerated".

**Webpage page-type taxonomy [E]:** `landingPage, aboutPage, teamPage, contactPage, pricingPage, servicesPage, portfolioPage, caseStudy, blogPage, blogArticle, researchPage, researchArticle, productPage, featurePage, documentationPage, careersPage, jobListing, loginPage, signUpPage, checkoutPage, dashboardPage, helpPage, faqPage, legalPage, eventPage, searchResultsPage, webPage`.

**Source metadata [E]:** app name, bundle id, window title, browser URL (via AppleEvents to Safari, Chrome, Arc, Brave, Edge, Opera, Vivaldi, Firefox, Dia), and OpenGraph tags.

**Prompts [E]:** full prompt templates are embedded in cstrings (JSON `{title, summary, tags, pageType}`, with rules against prompt injection).

---

## 10. Menu bar extra and app menus

**Menu sections [E]:** `ShotbaseMainMenuSection`, `ShotbaseCaptureMenuSection`, `ShotbaseHelpMenuSection`, `ShotbaseAppMenuFooterSection`, `ShotbaseRestrictedOnboardingMenuSection` (menus are restricted until onboarding completes). The menu is a custom-drawn window (`MenuWindow`, `MenuItemSubMenu`), not an NSMenu [I from types].

**Items [E]:**
- Capture: "New Capture", "Capture Area", "Capture Display", "Capture Window", "Capture Text", "Capture Web Page", "Capture Recording", "Capture Screenshot"
- Navigation: "Open Base", "Capture Tray", "Open Recent" / "No Recent Captures" (recent list if `showRecentInMenuBar`)
- Help and app: "Send Feedback", "Help Page", "Release Notes", "Upgrade to Pro", "About Shotbase...", "Check for Updates...", "Open Shotbase Website", "Restart onboarding", "Settings", "Quit app"

---

## 11. Onboarding

**Window [E]:** "Welcome to Shotbase", `OnboardingWindow`, `OnboardingModule`, `OnboardingView`. Layout is a two-column shell with an artwork right pane (`RightPane`), animated blobs, a splash reveal, and custom traffic lights.

**Steps (enum `OnboardingStep`) [E]:**

| # | Step | Screen | Copy |
|---|---|---|---|
| 1 | splash | `OnboardingSplashScreen` | "Make every shot count" / "The AI-powered capture workspace for screenshots, recordings, edits, and shareable links." |
| 2 | welcome | `OnboardingWelcomeScreen` | "Set up your local-first workspace for organised captures, polished edits, and shareable links." Sign-in is here: "Sign in via browser", "Continue on browser", "Opening browser…", "By signing up, you agree to our" "Terms of Service". |
| 3 | theme | `OnboardingThemeScreen` | "Choose your theme" / "Pick light or dark mode to match your style." |
| 4 | permissions | `OnboardingPermissionsScreen`, `OnboardingPermissionCard` | "Set up permissions": "Allow screen recording", "Allow accessibility access", "Permissions granted", "Restart & continue" |
| 5 | defaultTool | `OnboardingDefaultToolScreen` | "Make Shotbase your default screenshot tool?" / "Use Shotbase every time you take a screenshot with ⌘⇧5…". It detects conflicting apps (CleanShot X, Shottr, Screen Studio, Loom, Supercut) with "Quit them to avoid conflicts." It also shows a guided System Settings walkthrough ("In the sidebar, click … Keyboard Shortcuts"). |
| 6 | localAI | `OnboardingLocalAIScreen` | "Download Local AI files": "Download the files Shotbase needs to name, tag, and summarise captures privately on your Mac." Plus "No data collection", "Turn it off anytime", "Setup local AI" |
| 7 | preferences | `OnboardingPreferencesScreen` | "Choose how Shotbase runs on your Mac.", launch at login ("Open Shotbase automatically when your Mac starts.") |
| 8 | trialActivator | `OnboardingTrialActivatorScreen` | "Try the full Shotbase workflow, including AI organisation, editing, sharing, and webpage captures." "7-day free trial", "No card required". Bullets: "Your complete capture workflow.", "Tag smarter with AI-powered names and labels.", "Capture screenshots, recordings and web pages.", "Edit shots into polished visuals, demos, and exports.", "Organise everything in one local-first workspace." Confetti overlay on activation (`OnboardingTrialConfettiOverlayController`). |
| 9 | guide | `OnboardingGuideScreen`, `GuideCarouselPane` | 3-step carousel: "Learn the shortcut", "Choose your mode" ("Area, window, or display."), "Ready to try it?" |
| 10 | completion | `OnboardingCompletionScreen` | "Your first Shotbase moment" |

**After the steps [E]:**
- A guided first capture with coach marks (`OnboardingCompletionCoachMarkCoordinator`, `CoachMarkPanel`): "Take your first screenshot", "Use the hotkey to open the toolbar", "Capture a window", "Hover over your capture and click the copy button".
- A success overlay: "Your first capture is ready", with a share-to-X prefill "I just took my first capture with @shotbaseapp!".
- An intro overlay (`OnboardingIntroOverlayController`) with background music (`birds-in-space_main-full.m4a`) and an "Unmute app sounds" control.
- Resumable: `onboardingResumeStep`. Restartable from the menu.

---

## 12. Account, trial, paywall, devices

**Auth [E]:**
- Clerk through the system browser (`DesktopAuthenticationCoordinator`, `ConvexDesktopAuthenticationAPI`, PKCE `codeChallenge`). Deep link `shotbase://auth`.
- States: signedOut → openingBrowser → awaitingBrowser → exchanging → verifyingProfile.
- Copy: "Continue in your browser", "Finish profile setup in browser", "Reconnect your account".

**Devices [E]:**
- Device binding with Secure Enclave keys and DeviceCheck. "Device limit reached" ("Disconnect another device…"); a limit of **3 slots** ("one of your 3 slots").
- "Manage Devices" (web). "This Mac was disconnected", "Reconnect this Mac".

**Entitlements [E]:**
- `AccountEntitlementCoordinator`, signed Ed25519 lease (JWS) with offline grace and clock-rollback detection.
- Capabilities gated by Pro or trial: `canExport, canCopyCaptureOutput, canUseAIAnnotation, canCreateShareLink, canCreateWebCapture`.
- Free after the trial: capture, view, edit and pin still work. Locked items: "exporting, capture copying, AI annotation, and sharing".

**Plans [E]:** "Shotbase Pro", `trial | paid`, intervals `monthly | yearly` (monthly and yearly price in cents from the server). Billing runs on the web app (`/billing`, `billing?intent=`).

**Paywall / upgrade UI [E]:**
- Alert: `AccountEntitlementUpgradeAlertPanel`/`View`. "Upgrade to unlock Pro": "This account doesn’t have access to Shotbase Pro features. Upgrade to export, copy captures, and publish new or updated shared captures."
- Dashboard: `DashboardUpgradeCard` ("Your Pro trial has ended", "Don't lose your flow", "Upgrade now to keep all your Pro features active.") and `BillingBanner`.
- Subscription section, `DashboardSubscriptionSection`:
  - Status copy: "Your free trial ends …", "Your free trial ended …", "Subscription canceled", "You’ll keep Pro access until …", "You’ll be billed …", "Upcoming invoice", "Everything you need to capture, organize, and share your work."
  - Buttons: "Choose a plan", "Change plan", "Cancel subscription", "Resume subscription".
- Account card: profile (name, email, avatar), "Manage account", sign-out ("Sign out of Shotbase on this Mac. Your local captures will remain on this device.").
- Connection status: `connected / checking / offline / reconnectRequired / temporarilyUnavailable`.

---

## 13. Feedback

**Window [E]:** `FeedbackWindowController`, `FeedbackPanel`, `FeedbackView`. Header "Help us improve Shotbase".

**Form [E]:**
- Category: `featureRequest / bugReport / billingIssue / other` ("Feature issue", "Billing issue", "General feedback").
- "How often does this happen": `everyTime / sometimes / once / couldNotRetry`.
- "Describe your request or what went wrong…".
- "Affected share link", capture or project ID.
- "Attach files": up to 5 files, 20 MB each or a `.shotbase` up to 1 GB, 2 GB per day. Paste images.
- "Include Shotbase logs" (diagnostics NDJSON), "Open project folder".
- Sign-in is required.

---

## 14. Global hotkeys

**Actions (`HotkeyAction`) [E]:** `newCapture, captureTray, openLatestCapture, captureText, captureWebpage, captureArea, capturePreviousArea, captureDisplay, captureWindow, recordArea, recordDisplay, recordWindow, stopRecording, restartRecording, pauseResumeRecording, openDashboard`.

**UI labels [E]:** "New capture", "Open Capture Tray", "Edit latest capture", "Capture text", "Capture webpage", "Capture area", "Capture previous area", "Stop recording", "Restart recording in progress", "Pause/resume recording".

**Implementation [E]:** CGEventTap with an exclusive hotkey (`GuidedHotkeyProtectionSession`). Custom combos are stored in `hotkey_custom_combos` and disabled actions in `hotkey_disabled_actions`.

**System screenshot override [E]:** it can disable or replace macOS symbolic hotkeys (`com.apple.symbolichotkeys`: screenToFile, screenToClipboard, selectedAreaToFile, selectedAreaToClipboard, screenshotOptions), with "shotbaseDefault | macOSDefault | mixed".

**Default key bindings:** not recovered (**gap**). The only one evidenced is ⌘⇧5 as the default "open toolbar" when Shotbase is set as the default tool [E]. Dashboard search is ⌘K [E]. In-editor key handling lives in `EditorKeyboardManager` (bindings not recovered).

---

## 15. Assets (Assets.car, ~110 MB)

| Category | Assets |
|---|---|
| Wallpapers | `wallpaper-001…055` (JPEG, full size) + `wallpaper-thumb-001…055`; `macos-sonoma-3840x2160` |
| Scene shadows | `Shadow-01…14` (+ `Shadow-thumb-*`), `Shadow-Overlay`, `Shadow-Underlay` |
| Browser frames | `{Arc,Chrome,Safari,Dia}-{Light,Dark}-{lightmode,darkmode}` |
| Cursor skins | `Pointer-*`, `Circle-*`, `Wedge-*`, `CircleCursor`, `WedgeCursor`, plus `circle-thumbn-{dark,light}`. A full macOS cursor set `Type=…` (Arrow, Pointing/Open/Closed Hand, Resize *, Move *, Text, Help, Hourglass, Screenshot Camera, Zoom In/Out, …) used to re-render recorded cursors. |
| Tool cursors | `pencil-cursor`, `highlighter-cursor`, `cut-cursor`; custom SF symbols `arrow-curve-icon`, `arrow-double-icon` |
| Onboarding / marketing | `Welcome image`, `Trial Image`, `trial-clip`, `Guide image`, `Preferences image`, `Capute Overlay` (sic), `Dock`, `Keyboard`, `keys`, `completionbubble`, `quick-access-thumbnail(-1,-2)`, `editor-preview`, `scroll-preview`, `light-llm`/`dark-llm`, `my-notion-face-portrait`, `debug-avatar`, `debug-wallpaper` |
| Theme cards | `system-theme-card`, `light-mode-theme-card`, `dark-mode-theme-card` |
| AI model icons | `qwen-model-icon`, `liquid{dark,light}-model-icon`, `opengvlab-model-icon` |
| App | `AppIcon`, `MenuBarIcon`, `nativeScreenshotIcon`, `crashRecoveryIcon`, `ShotbaseDocument.icns` |
| SF Symbols used (sample) [E] | `camera.viewfinder, rectangle.dashed, rectangle.dashed.badge.record, text.viewfinder, video.fill, microphone.slash.fill, speaker.slash.fill, pin.fill, tray.fill, folder.fill.badge.plus, bell.fill, tag.fill, square.and.arrow.up.fill, doc.on.doc, trash.fill, eye.fill, lock.fill, cloud.fill, icloud.slash.fill, sidebar.left, slider.horizontal.3, gearshape.fill, sparkles-like seal.fill, star.fill, crop/rotate.left.fill/rotate.right.fill, move.3d, rotate.3d, line.diagonal.arrow, pencil.tip, text.redaction, text.aligncenter, creditcard.fill, wrench.and.screwdriver, gobackward.15/goforward.15, play.fill, pause.fill, stop.circle.fill, plus/minus.magnifyingglass, lightbulb.min.fill, person.fill, heart.fill` |

## 16. Sounds [E]

| Event key | File |
|---|---|
| `screenshotCapture` (rotates through 3) | `Screenshot Sound 01/02/03.mp3` |
| `countdownTick` | `timer-tick.mp3` |
| `countdownCancel` | — |
| `onboardingIntro` | `birds-in-space_main-full.m4a` (music) |
| `onboardingCollision1/2` | `Item Collide Hit 01/02.wav` |
| `onboardingImpactParticles` | `Impact Particles.wav` |
| `onboardingLegoBuild1/2` | `Lego build 1/2.wav` |

All are gated by `appSoundsEnabled`.

---

## 17. Settings keys (UserDefaults, prefix `Shotbase.`) [E]

**General:** `appTheme`, `launchAtLoginEnabled`, `appSoundsEnabled`, `showRecentInMenuBar`, `reminderTriggerTime`, `historyRetentionPeriod`, `quickAccessDismissDelay`, `captureTrayFilter`, `selectedDashboardTab`, `selectedDashboardSettingsTab`, `dashboardFolders`.

**Capture:**
- `captureQuality`, `recordingCaptureQuality`, `defaultScreenshotFormat`, `defaultRecordingQuality`
- `freezeScreenDuringScreenshotSelection`, `captureScreenshotAreaOnMouseRelease`, `startRecordingAreaOnMouseRelease`, `hideDesktopIconsDuringCapture`, `askForCaptureNameAfterCapture`
- `captureLibraryDirectoryPath` / `BookmarkData`
- `lastUserSelectedCaptureMode`, `previousAreaCaptureSelection`, `timerDuration`, `audioMode`, `selectedAudioAppBundleIDs`
- `selectedCameraDeviceID`, `selectedMicrophoneDeviceID`, `isCameraActive`, `isMicrophoneActive`, `showCameraPreview`, `cameraPreviewPosition`, `cameraPreviewDisplayID`, `isScrollModifierActive`

**Post-capture:** `open{Screenshot,Recording,WebCapture}InEditorAfterCapture`, `copy{…}ToClipboardAfterCapture`, `copy{Screenshot,Recording}ToClipboardAfterEditing`, `show{…}QuickAccessOverlayAfterCapture`, `pinScreenshotToScreenAfterCapture`, `createRecordingZoomsAutomatically`.

**System:** `disableSystemScreenshotShortcuts`, `setAsDefaultCaptureTool`, `hotkeyDefaultsVersion`.

**AI:** `aiAnnotationEnabled`, `aiAnnotationModelID`, `aiAnnotationModelDownloadState`, `aiModelDirectoryPath` / `BookmarkData`, `aiRegenerate{Title,Summary,Tags}AfterEditorSave`, `pauseAIAnnotationsWhileRecording`, `hideAISummarySetupPrompt`.

**Editor tools:** `shapeTool.*`, `textTool.*`, `drawTool.*`, `markerTool.*`, `pixelateTool.*`, `spotlightTool.*`, `counterTool.*`, `motionEffect.{zoom,zoomMode}`, `motionExport.*`, `editor.motionPreview{Quality,LowPower}`.

**Onboarding / account:** `hasShownOnboardingIntro`, `onboardingResumeStep`, `deviceSetupComplete`, `requiresNativeSignIn`, `editorRunWasClean`.

**Confirmations:** `dashboard.skipSharedCaptureUpdateConfirmation`, `sharedCapture.skip{MotionToStatic,StaticToMotion}UpdateConfirmation`, `hideCaptureLibraryDirectoryChangeWarning`, `quickAccess.videoDragPopoverDismissed`, `CropEditor.snapDisableHint.*`, `changelog.dismissedIDs`.

---

## 18. Design system (tokens)

Figma-exported tokens are loaded at runtime by `DesignTokenManager`. Access is by `Color.token("…")` and modifiers `.foregroundToken`, `.backgroundToken`, `.paddingToken`, `.cornerRadiusToken` (README in Resources) [E].

**Palette (`colors.primitives.json`) [E]:** the Tailwind v4 palette (zinc, red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, indigo, violet, purple, fuchsia, pink). Neutral is **zinc**. **Primary = sky**: 50 `#F0F9FF`, 100 `#DFF2FE`, 200 `#B8E6FE`, 300 `#74D4FF`, 400 `#00BCFF`, **500 `#00A6F4`**, 600 `#0084D1`, 700 `#0069A8`, 800 `#00598A`, 900 `#024A70`.

**Semantic tokens (`tokens.json`, 85 tokens, light/dark) [E]:**

| Group | Light / dark values |
|---|---|
| Surfaces | `surface/container/default` zinc50/zinc900; `stack 01` zinc100/zinc800; `menu` white/zinc950; `border/default` zinc200/zinc800 |
| Editor | base zinc100/zinc900; panel default white/zinc800; panel stacks 1–4 escalating zinc; slider zinc900/white |
| Text & icon | default zinc900/zinc50; subtext zinc500/zinc400; subtle zinc400/zinc500; on colour zinc50; primary sky500; brand |
| Buttons | primary base sky500 (hover sky400), text zinc50; secondary zinc50/zinc700 (hover zinc200/zinc600); destructive red500 (hover red400); toggle and active-modifier sky tints; nav menu item active/inactive; corner radius = `radius.large` (8) |
| Chips | reminder = emerald, notes = orange, shared = sky; tags: reminder = yellow, system-generated (AI) = primary |
| Badges | counter active primary / inactive zinc; thumbnail reminder yellow300, video primary300 |

**Spacing (`spacing.primitives`) [E]:** 0, 01=2, 02=4, 03=6, 04=8, 05=12, 06=16, 07=24, 08=32, 09=40, 10=48, 11=64, 12=80, 13=96, 14=160.

**Radius [E]:** none 0, small 4, medium 8, large 8, x-large 12, xx-large 16, xxx-large 20, circle 300.

**Type scale (SF Pro implied) [E]:**

| Style | Weight | Size / line height |
|---|---|---|
| header/large title | Bold | 26 / 120% |
| header/title 1 | Medium | 22 |
| header/title 2 | Medium | 18 |
| header/title 3 | Medium | 16 |
| header/headline | Medium | 14 |
| primary/body | Regular | 13 / 150% |
| primary/body 2 | Medium | 13 / 150% |
| primary/body 3 | Semibold | 13 / 150% |
| information/callout | Bold | 12 |
| information/subheadline | Bold | 11 |
| information/footnote | Bold | 10 |
| information/caption 1 | Regular | 10 |
| information/caption 2 | Medium | 10 |
| button/small | Medium | 11 |
| button/default | Medium | 13 |

Button icons are 11 pt (small 10).

**Component kit [E]:**
- Buttons: `StandardButton` (primary, secondary, prominentSecondary, tertiary, destructive; small/default; loading; shortcut hint), `IconButton`, `SplitButton`, `TabButton` (underline indicator), `CollapseButton`
- Inputs: `EditorRadioButton(Grid)`, input field (default, medium, small, editor, editorStacked, textArea), toggle, slider with key-repeat ("Use arrow keys to adjust, Shift with arrows for larger steps, and Home or End…")
- Pickers: `DatePicker`, `TimePicker` (slot-machine style), `ColorPickerPresetGrid`, `CircularProgressBar`, `ProgressBar`
- Overlays: `OverlayModalPanel` (backdrop and staggered entrance), custom tooltips with shortcut glyphs (`TooltipPresenter`), toasts (`ToastManager`, `ToastPanel`, success/info/error with action buttons)
- Backgrounds: `MatrixDotBackgroundView`, `CheckerboardBackgroundView`
- Celebration: `ConfettiView`

---

## 19. Gaps that need decompilation or runtime observation

1. **Default hotkey bindings** for every `HotkeyAction`, the Quick Access hover hotkeys, and the editor tool shortcuts (`EditorKeyboardManager`, tooltip shortcut glyphs). Key-code tables exist, but the default values sit in code.
2. **Exact numeric ranges and defaults** for sliders: padding, radius, blur, noise, shadow, zoom amount/cap, motion-blur strengths, cursor size, smoothing, camera size/roundness, pixelation, spotlight opacity, and the counter and font size presets.
3. **Gradient presets** (hex pairs) and the **frame preset dimensions**. Partial hexes such as `FF2754`, `0098FF` and `D000FF` are seen but not mapped.
4. **Layout specifics:** toolbar order and icon per button, menu ordering and separators, window sizes. These are best taken from screenshots.
5. **Pricing:** amounts come from the server. Plan text and feature lists on the web paywall are not in the binary.
6. **Shared web page** (comments and reactions): server-side and not in the app.
7. Some short labels came out partly garbled by small-string recovery, for example "Quick Ac…review", "Esc to …capture" and "yt-bann…". Verify these in Ghidra.
8. The **XPC service** internals and exact model-selection heuristics ("Recommended for your system", RAM thresholds).
