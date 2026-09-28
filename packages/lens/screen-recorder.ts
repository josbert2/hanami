import { execFile } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Plugin } from "vite";

export const RECORDING_UPLOAD_PATH = "/__react-scan/grabacion";
export const RECORDING_FILES_PATH = "/__react-scan/grabaciones";
export const RECORDING_EXPORT_PATH = "/__react-scan/grabacion-exportar";
export const FONTS_PATH = "/__react-scan/fuentes";

const RECORDINGS_DIR = join(homedir(), ".cache", "agentation", "grabaciones");
const RECORDING_FILE_NAME = "grabacion.webm";
const RECORDING_ID_PATTERN = /^[a-z0-9-]+$/;
const FRAME_FILE_PATTERN = /^fotograma-\d+\.png$/;
const EXPORT_FILE_PATTERN = /^editado-\d+\.(mp4|gif)$/;
const MAX_FRAMES = 12;
const FRAME_WIDTH_PX = 1280;
const MAX_UPLOAD_BYTES = 300 * 1024 * 1024;
const FFMPEG_TIMEOUT_MS = 120_000;
const EXPORT_TIMEOUT_MS = 10 * 60 * 1000;
const ZOOM_LEAD_SECONDS = 0.35;
const ZOOM_HOLD_SECONDS = 1.6;
const ZOOM_RAMP_SECONDS = 0.35;
const MAX_ZOOMS = 16;
const GIF_FPS = 12;
const GIF_MAX_WIDTH_PX = 960;

interface ZoomPoint {
  seconds: number;
  x: number;
  y: number;
}

interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

interface SubtitleStyle {
  font: string;
  size: number;
  color: string;
  background: string;
  backgroundOpacity: number;
  position: "abajo" | "arriba" | "centro";
  isBold: boolean;
}

interface ExportRequest {
  id: string;
  trimStart: number;
  trimEnd: number;
  speed: number;
  zoomLevel: number;
  zooms: Array<ZoomPoint>;
  format: "mp4" | "gif";
  videoWidth: number;
  videoHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  videoX: number;
  videoY: number;
  backgroundPng?: string;
  maskPng?: string;
  subtitles?: Array<SubtitleCue>;
  subtitleStyle?: SubtitleStyle;
}

const runFile = promisify(execFile);

const readRawBody = async (request: IncomingMessage) => {
  const chunks: Array<Buffer> = [];
  let totalBytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buffer.length;
    if (totalBytes > MAX_UPLOAD_BYTES) throw new Error("La grabación es demasiado grande");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
};

const sendJson = (response: ServerResponse, statusCode: number, payload: unknown) => {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(payload));
};

// MediaRecorder webm files carry no duration, so extract one frame per second and keep an even spread.
const extractFrames = async (recordingDir: string) => {
  await runFile(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      join(recordingDir, RECORDING_FILE_NAME),
      "-vf",
      `fps=1,scale='min(${FRAME_WIDTH_PX},iw)':-2`,
      join(recordingDir, "cuadro-%04d.png"),
    ],
    { timeout: FFMPEG_TIMEOUT_MS },
  );
  const rawFrames = readdirSync(recordingDir)
    .filter((fileName) => /^cuadro-\d+\.png$/.test(fileName))
    .sort();
  const step = Math.max(1, rawFrames.length / MAX_FRAMES);
  const keptFrames = new Set(
    Array.from(
      { length: Math.min(MAX_FRAMES, rawFrames.length) },
      (_, frameIndex) => rawFrames[Math.min(rawFrames.length - 1, Math.floor(frameIndex * step))],
    ),
  );
  const framePaths: Array<string> = [];
  for (const rawFrame of rawFrames) {
    if (keptFrames.has(rawFrame)) {
      const frameName = `fotograma-${String(framePaths.length + 1).padStart(2, "0")}.png`;
      writeFileSync(join(recordingDir, frameName), readFileSync(join(recordingDir, rawFrame)));
      framePaths.push(join(recordingDir, frameName));
    }
    rmSync(join(recordingDir, rawFrame));
  }
  return framePaths;
};

const readOrigin = (request: IncomingMessage) => `http://${request.headers.host ?? "localhost"}`;

const readJsonBody = async <T>(request: IncomingMessage): Promise<T> =>
  JSON.parse((await readRawBody(request)).toString("utf8"));

const toFiniteNumber = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const writeDataUrl = (dataUrl: string | undefined, filePath: string) => {
  const dataMatch = /^data:image\/png;base64,(.+)$/s.exec(dataUrl ?? "");
  if (!dataMatch) return false;
  writeFileSync(filePath, Buffer.from(dataMatch[1], "base64"));
  return true;
};

const SUBTITLE_ALIGNMENTS: Record<SubtitleStyle["position"], number> = {
  abajo: 2,
  arriba: 8,
  centro: 5,
};
const HEX_COLOR_PATTERN = /^#([0-9a-f]{6})$/i;
const FONT_NAME_PATTERN = /^[\w .,&'-]{1,80}$/;

// ASS colours are &HAABBGGRR, where AA=00 is opaque.
const toAssColor = (hexColor: string, opacity = 1) => {
  const colorMatch = HEX_COLOR_PATTERN.exec(hexColor) ?? HEX_COLOR_PATTERN.exec("#ffffff");
  const [red, green, blue] = [0, 2, 4].map((offset) =>
    (colorMatch?.[1] ?? "ffffff").slice(offset, offset + 2),
  );
  const alpha = Math.round((1 - Math.min(1, Math.max(0, opacity))) * 255)
    .toString(16)
    .padStart(2, "0");
  return `&H${alpha}${blue}${green}${red}`.toUpperCase();
};

const toAssTime = (totalSeconds: number) => {
  const safeSeconds = Math.max(0, totalSeconds);
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = (safeSeconds % 60).toFixed(2).padStart(5, "0");
  return `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`;
};

const escapeAssText = (text: string) => text.replace(/[{}]/g, "").replace(/\r?\n/g, "\\N");

const buildAssFile = (
  subtitles: Array<SubtitleCue>,
  subtitleStyle: SubtitleStyle,
  frameWidth: number,
  frameHeight: number,
  toOutputSeconds: (sourceSeconds: number) => number,
) => {
  const fontSize = Math.round(Math.min(160, Math.max(10, subtitleStyle.size)));
  const font = FONT_NAME_PATTERN.test(subtitleStyle.font) ? subtitleStyle.font : "DejaVu Sans";
  const boxPadding = Math.round(fontSize * 0.35);
  const verticalMargin = Math.round(frameHeight * 0.06);
  const styleLine = [
    "Default",
    font,
    fontSize,
    toAssColor(subtitleStyle.color),
    "&H000000FF",
    toAssColor(subtitleStyle.background, subtitleStyle.backgroundOpacity),
    toAssColor(subtitleStyle.background, subtitleStyle.backgroundOpacity),
    subtitleStyle.isBold ? -1 : 0,
    0,
    0,
    0,
    100,
    100,
    0,
    0,
    subtitleStyle.backgroundOpacity > 0 ? 3 : 1,
    subtitleStyle.backgroundOpacity > 0 ? boxPadding : Math.max(1, Math.round(fontSize * 0.06)),
    0,
    SUBTITLE_ALIGNMENTS[subtitleStyle.position] ?? 2,
    Math.round(frameWidth * 0.06),
    Math.round(frameWidth * 0.06),
    verticalMargin,
    1,
  ].join(",");
  const dialogueLines = subtitles
    .filter((cue) => cue.text.trim() && cue.end > cue.start)
    .map(
      (cue) =>
        `Dialogue: 0,${toAssTime(toOutputSeconds(cue.start))},${toAssTime(toOutputSeconds(cue.end))},Default,,0,0,0,,${escapeAssText(cue.text.trim())}`,
    );
  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${frameWidth}`,
    `PlayResY: ${frameHeight}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: ${styleLine}`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...dialogueLines,
    "",
  ].join("\n");
};

const listFontFamilies = async () => {
  const { stdout } = await runFile("fc-list", [":", "family"], { timeout: FFMPEG_TIMEOUT_MS });
  return Array.from(
    new Set(
      stdout
        .split("\n")
        .map((fontLine) => fontLine.split(",")[0].trim())
        .filter((family) => family && FONT_NAME_PATTERN.test(family)),
    ),
  ).sort((first, second) => first.localeCompare(second));
};

// Each click becomes a smooth bump: zoom in just before it, hold, then zoom back out.
const buildZoomExpressions = (zooms: Array<ZoomPoint>, zoomLevel: number) => {
  const bumps = zooms.slice(0, MAX_ZOOMS).map((zoom) => {
    const startSeconds = (zoom.seconds - ZOOM_LEAD_SECONDS).toFixed(3);
    const endSeconds = (zoom.seconds + ZOOM_HOLD_SECONDS).toFixed(3);
    return `clip((t-${startSeconds})/${ZOOM_RAMP_SECONDS},0,1)*clip((${endSeconds}-t)/${ZOOM_RAMP_SECONDS},0,1)`;
  });
  if (!bumps.length) return null;
  const strength = bumps.reduce((combined, bump) => `max(${combined},${bump})`);
  const weightSum = bumps.join("+");
  const focusX = zooms
    .slice(0, MAX_ZOOMS)
    .map((zoom, zoomIndex) => `${bumps[zoomIndex]}*${Math.round(zoom.x)}`)
    .join("+");
  const focusY = zooms
    .slice(0, MAX_ZOOMS)
    .map((zoom, zoomIndex) => `${bumps[zoomIndex]}*${Math.round(zoom.y)}`)
    .join("+");
  return {
    zoom: `(1+${(zoomLevel - 1).toFixed(3)}*${strength})`,
    focusX: `((${focusX})/max(${weightSum},0.0001))`,
    focusY: `((${focusY})/max(${weightSum},0.0001))`,
  };
};

const hasAudioStream = async (videoPath: string) => {
  try {
    const { stdout } = await runFile(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "a",
        "-show_entries",
        "stream=index",
        "-of",
        "csv=p=0",
        videoPath,
      ],
      { timeout: FFMPEG_TIMEOUT_MS },
    );
    return stdout.trim().length > 0;
  } catch {
    return false;
  }
};

// atempo accepts 0.5–2 per instance, so chain it for faster speeds.
const buildAudioChain = (trimStart: number, trimEnd: number, speed: number) => {
  const tempoFilters: Array<string> = [];
  let remainingSpeed = speed;
  while (remainingSpeed > 2) {
    tempoFilters.push("atempo=2");
    remainingSpeed /= 2;
  }
  while (remainingSpeed < 0.5) {
    tempoFilters.push("atempo=0.5");
    remainingSpeed /= 0.5;
  }
  tempoFilters.push(`atempo=${remainingSpeed.toFixed(4)}`);
  return `[0:a]atrim=start=${trimStart}:end=${trimEnd},asetpts=PTS-STARTPTS,${tempoFilters.join(",")}[aout]`;
};

// MediaRecorder writes webm without cues or duration; a quick remux makes it seekable.
const remuxForSeeking = async (rawPath: string, finalPath: string) => {
  try {
    await runFile("ffmpeg", ["-y", "-loglevel", "error", "-i", rawPath, "-c", "copy", finalPath], {
      timeout: FFMPEG_TIMEOUT_MS,
    });
    rmSync(rawPath);
  } catch {
    writeFileSync(finalPath, readFileSync(rawPath));
    rmSync(rawPath);
  }
};

const exportRecording = async (exportRequest: ExportRequest) => {
  const recordingDir = join(RECORDINGS_DIR, exportRequest.id);
  const videoWidth = Math.round(toFiniteNumber(exportRequest.videoWidth, 0) / 2) * 2;
  const videoHeight = Math.round(toFiniteNumber(exportRequest.videoHeight, 0) / 2) * 2;
  if (!videoWidth || !videoHeight) throw new Error("Faltan las medidas del video");
  const trimStart = Math.max(0, toFiniteNumber(exportRequest.trimStart, 0));
  const trimEnd = Math.max(trimStart + 0.2, toFiniteNumber(exportRequest.trimEnd, trimStart + 1));
  const speed = Math.min(4, Math.max(0.25, toFiniteNumber(exportRequest.speed, 1)));
  const zoomExpressions = buildZoomExpressions(
    (exportRequest.zooms ?? [])
      .filter((zoom) => zoom.seconds >= trimStart && zoom.seconds <= trimEnd)
      .map((zoom) => ({ ...zoom, seconds: zoom.seconds - trimStart })),
    Math.min(3, Math.max(1, toFiniteNumber(exportRequest.zoomLevel, 1.8))),
  );
  const hasTemplate =
    writeDataUrl(exportRequest.backgroundPng, join(recordingDir, "plantilla-fondo.png")) &&
    writeDataUrl(exportRequest.maskPng, join(recordingDir, "plantilla-mascara.png"));

  const videoChain = [
    `[0:v]trim=start=${trimStart}:end=${trimEnd},setpts=PTS-STARTPTS,scale=${videoWidth}:${videoHeight}`,
    zoomExpressions &&
      `scale=w='trunc(iw*${zoomExpressions.zoom}/2)*2':h='trunc(ih*${zoomExpressions.zoom}/2)*2':eval=frame`,
    zoomExpressions &&
      `crop=${videoWidth}:${videoHeight}:x='clip(${zoomExpressions.focusX}*${zoomExpressions.zoom}-${videoWidth / 2},0,iw-${videoWidth})':y='clip(${zoomExpressions.focusY}*${zoomExpressions.zoom}-${videoHeight / 2},0,ih-${videoHeight})'`,
    `setpts=PTS/${speed}`,
  ]
    .filter(Boolean)
    .join(",");

  const filterParts = [`${videoChain}[clip]`];
  let lastLabel = "clip";
  if (hasTemplate) {
    filterParts.push(`[2:v]format=gray,scale=${videoWidth}:${videoHeight}[mask]`);
    filterParts.push(`[clip]format=rgba[clipRgba]`);
    filterParts.push(`[clipRgba][mask]alphamerge[rounded]`);
    filterParts.push(
      `[1:v][rounded]overlay=${Math.round(exportRequest.videoX)}:${Math.round(exportRequest.videoY)}:shortest=1[composed]`,
    );
    lastLabel = "composed";
  }
  const subtitles = (exportRequest.subtitles ?? []).filter(
    (cue) => cue.end > trimStart && cue.start < trimEnd,
  );
  if (subtitles.length && exportRequest.subtitleStyle) {
    const frameWidth = hasTemplate ? Math.round(exportRequest.canvasWidth) : videoWidth;
    const frameHeight = hasTemplate ? Math.round(exportRequest.canvasHeight) : videoHeight;
    const assPath = join(recordingDir, "subtitulos.ass");
    writeFileSync(
      assPath,
      buildAssFile(
        subtitles,
        exportRequest.subtitleStyle,
        frameWidth,
        frameHeight,
        (sourceSeconds) => Math.max(0, (sourceSeconds - trimStart) / speed),
      ),
    );
    filterParts.push(`[${lastLabel}]ass=filename='${assPath}'[subtitled]`);
    lastLabel = "subtitled";
  }
  const exportName = `editado-${Date.now()}.${exportRequest.format === "gif" ? "gif" : "mp4"}`;
  const exportPath = join(recordingDir, exportName);
  if (exportRequest.format === "gif") {
    filterParts.push(
      `[${lastLabel}]fps=${GIF_FPS},scale='min(${GIF_MAX_WIDTH_PX},iw)':-2:flags=lanczos,split[gifA][gifB]`,
      `[gifA]palettegen=stats_mode=diff[palette]`,
      `[gifB][palette]paletteuse=dither=sierra2_4a[out]`,
    );
  } else {
    filterParts.push(`[${lastLabel}]pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p[out]`);
  }

  const outputSeconds = ((trimEnd - trimStart) / speed).toFixed(3);
  const includeAudio =
    exportRequest.format !== "gif" &&
    (await hasAudioStream(join(recordingDir, RECORDING_FILE_NAME)));
  const ffmpegArguments = [
    "-y",
    "-loglevel",
    "error",
    "-i",
    join(recordingDir, RECORDING_FILE_NAME),
    ...(hasTemplate
      ? [
          "-loop",
          "1",
          "-framerate",
          "30",
          "-t",
          outputSeconds,
          "-i",
          join(recordingDir, "plantilla-fondo.png"),
          "-loop",
          "1",
          "-framerate",
          "30",
          "-t",
          outputSeconds,
          "-i",
          join(recordingDir, "plantilla-mascara.png"),
        ]
      : []),
    "-filter_complex",
    [...filterParts, ...(includeAudio ? [buildAudioChain(trimStart, trimEnd, speed)] : [])].join(
      ";",
    ),
    "-map",
    "[out]",
    ...(includeAudio ? ["-map", "[aout]", "-c:a", "aac", "-b:a", "160k"] : []),
    ...(exportRequest.format === "gif"
      ? []
      : ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-movflags", "+faststart"]),
    exportPath,
  ];
  await runFile("ffmpeg", ffmpegArguments, {
    timeout: EXPORT_TIMEOUT_MS,
    maxBuffer: 16 * 1024 * 1024,
  });
  return { exportName, exportPath };
};

export const screenRecorder = (): Plugin => ({
  name: "react-scan-screen-recorder",
  apply: "serve",
  configureServer: (server) => {
    server.middlewares.use(RECORDING_UPLOAD_PATH, async (request, response) => {
      if (request.method !== "POST") return sendJson(response, 405, { error: "Solo POST" });
      const recordingId =
        new URL(request.url ?? "", "http://localhost").searchParams.get("id") ?? "";
      if (!RECORDING_ID_PATTERN.test(recordingId))
        return sendJson(response, 400, { error: "id inválido" });
      try {
        const recordingDir = join(RECORDINGS_DIR, recordingId);
        mkdirSync(recordingDir, { recursive: true });
        const rawRecordingPath = join(recordingDir, "grabacion-cruda.webm");
        writeFileSync(rawRecordingPath, await readRawBody(request));
        await remuxForSeeking(rawRecordingPath, join(recordingDir, RECORDING_FILE_NAME));
        const searchParams = new URL(request.url ?? "", "http://localhost").searchParams;
        writeFileSync(
          join(recordingDir, "meta.json"),
          `${JSON.stringify(
            {
              id: recordingId,
              pagina: searchParams.get("pagina") ?? "",
              espacio: (searchParams.get("espacio") ?? "").slice(0, 60),
              duracion: searchParams.get("duracion") ?? "",
              creado: new Date().toISOString(),
            },
            null,
            2,
          )}\n`,
        );
        const framePaths = await extractFrames(recordingDir).catch(() => []);
        sendJson(response, 201, {
          videoUrl: `${readOrigin(request)}${RECORDING_FILES_PATH}/${recordingId}/${RECORDING_FILE_NAME}`,
          videoPath: join(recordingDir, RECORDING_FILE_NAME),
          framePaths,
        });
      } catch (error) {
        sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
      }
    });

    server.middlewares.use(FONTS_PATH, async (_request, response) => {
      try {
        sendJson(response, 200, { fonts: await listFontFamilies() });
      } catch {
        sendJson(response, 200, { fonts: ["DejaVu Sans"] });
      }
    });

    server.middlewares.use(RECORDING_EXPORT_PATH, async (request, response) => {
      if (request.method !== "POST") return sendJson(response, 405, { error: "Solo POST" });
      try {
        const exportRequest = await readJsonBody<ExportRequest>(request);
        if (!RECORDING_ID_PATTERN.test(exportRequest.id ?? ""))
          return sendJson(response, 400, { error: "id inválido" });
        const { exportName, exportPath } = await exportRecording(exportRequest);
        sendJson(response, 201, {
          url: `${readOrigin(request)}${RECORDING_FILES_PATH}/${exportRequest.id}/${exportName}`,
          path: exportPath,
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        sendJson(response, 500, { error: errorMessage.split("\n").slice(-3).join(" ") });
      }
    });

    server.middlewares.use(RECORDING_FILES_PATH, (request, response) => {
      const [recordingId = "", fileName = ""] = (request.url ?? "")
        .split(/[?#]/)[0]
        .split("/")
        .filter(Boolean);
      const isAllowedFile =
        fileName === RECORDING_FILE_NAME ||
        FRAME_FILE_PATTERN.test(fileName) ||
        EXPORT_FILE_PATTERN.test(fileName);
      if (!RECORDING_ID_PATTERN.test(recordingId) || !isAllowedFile) {
        response.statusCode = 404;
        return response.end("No encontrado");
      }
      try {
        const fileContent = readFileSync(join(RECORDINGS_DIR, recordingId, fileName));
        const contentTypes: Record<string, string> = {
          png: "image/png",
          mp4: "video/mp4",
          gif: "image/gif",
          webm: "video/webm",
        };
        response.setHeader(
          "Content-Type",
          contentTypes[fileName.split(".").pop() ?? ""] ?? "application/octet-stream",
        );
        response.end(fileContent);
      } catch {
        response.statusCode = 404;
        response.end("No encontrado");
      }
    });
  },
});
