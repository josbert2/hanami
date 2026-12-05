// Ajustes → Integraciones → Luces Govee: the lights you pick follow the sessions. Blue while Claude works, a few amber
// pulses when it waits for you (a permission or a question), green for a moment when it finishes, and then back to how
// they were before (power, brightness and color, read from Govee when the first run started).
// Uses Govee's cloud API (openapi.api.govee.com), the one the key from Govee Home → Perfil → Apply for API Key opens.
import { spawn } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { IS_WINDOWS } from "./platform.mjs";
import { fileURLToPath } from "node:url";

const API_URL = "https://openapi.api.govee.com/router/api/v1";
const REQUEST_TIMEOUT_MS = 8000;
const FINISHED_HOLD_MS = 3000;
// An effect needs a moment to load and be seen: it stays longer than a plain green.
const FINISHED_EFFECT_HOLD_MS = 6000;
const PULSE_COUNT = 3;
const PULSE_MS = 700;
const PULSE_LOW_BRIGHTNESS = 10;
const PULSE_HIGH_BRIGHTNESS = 100;
// Its own file, not workspaces-settings.json: the key is a secret and stays out of whatever copies the settings around.
const CONFIG_FILE = join(homedir(), ".config", "react-scan-lens", "govee.json");
const DEFAULT_COLORS = { working: "#2f6bff", finished: "#22c55e", attention: "#ffa500" };
// A Govee scene (by its name) instead of the plain color; "" is the color. Each light has its own catalog, so a light
// without that scene shows the color.
const DEFAULT_EFFECTS = { working: "", finished: "", attention: "" };
// output: the loopback device's name as Windows shows it, "" for whatever Windows plays through.
const DEFAULT_SOUND = { enabled: false, color: "#ffffff", sensitivity: 5, output: "" };
const DEFAULT_CONFIG = { enabled: false, apiKey: "", devices: [], colors: DEFAULT_COLORS, effects: DEFAULT_EFFECTS, brightness: 40, sound: DEFAULT_SOUND };
const SOUND_SCRIPT = fileURLToPath(new URL("./govee-sound.py", import.meta.url));
const SOUND_HEARTBEAT_MS = 6000;
const LIGHT_STATES = ["idle", "working", "attention", "finished"];
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const readConfig = () => {
  try {
    const saved = JSON.parse(readFileSync(CONFIG_FILE, "utf8"));
    return { ...DEFAULT_CONFIG, ...saved, colors: { ...DEFAULT_COLORS, ...saved.colors }, effects: { ...DEFAULT_EFFECTS, ...saved.effects }, sound: { ...DEFAULT_SOUND, ...saved.sound } };
  } catch {
    return structuredClone(DEFAULT_CONFIG);
  }
};
let config = readConfig();

const writeConfig = () => {
  mkdirSync(dirname(CONFIG_FILE), { recursive: true });
  const temporary = `${CONFIG_FILE}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  renameSync(temporary, CONFIG_FILE);
  if (existsSync(CONFIG_FILE)) chmodSync(CONFIG_FILE, 0o600);
};

const keyHint = (apiKey) => (apiKey ? `••••${apiKey.slice(-4)}` : "");

/** What Ajustes reads: never the key itself, only its last four characters. */
export const goveeStatus = () => ({
  enabled: config.enabled,
  hasKey: Boolean(config.apiKey),
  keyHint: keyHint(config.apiKey),
  devices: config.devices,
  colors: config.colors,
  effects: config.effects,
  brightness: config.brightness,
  sound: { ...config.sound, listener: soundListener && Date.now() - soundListener.at < SOUND_HEARTBEAT_MS ? soundListener : null, error: soundError },
  light: appliedState,
  lastError,
});

export const updateGovee = (changes) => {
  if (typeof changes.apiKey === "string") config.apiKey = changes.apiKey.trim();
  if (typeof changes.enabled === "boolean") config.enabled = changes.enabled;
  if (Array.isArray(changes.devices)) {
    config.devices = changes.devices
      .filter((device) => device && typeof device.sku === "string" && typeof device.device === "string")
      .map((device) => ({ sku: device.sku, device: device.device, name: String(device.name ?? device.sku) }));
  }
  for (const [key, value] of Object.entries(changes.colors ?? {})) {
    if (key in DEFAULT_COLORS && HEX_COLOR.test(String(value))) config.colors[key] = String(value).toLowerCase();
  }
  for (const [key, value] of Object.entries(changes.effects ?? {})) {
    if (key in DEFAULT_EFFECTS && typeof value === "string") config.effects[key] = value.slice(0, 120);
  }
  const brightness = Number(changes.brightness);
  if (Number.isInteger(brightness) && brightness >= 1 && brightness <= 100) config.brightness = brightness;
  const sound = changes.sound ?? {};
  if (typeof sound.enabled === "boolean") config.sound.enabled = sound.enabled;
  if (HEX_COLOR.test(String(sound.color))) config.sound.color = String(sound.color).toLowerCase();
  const sensitivity = Number(sound.sensitivity);
  if (Number.isInteger(sensitivity) && sensitivity >= 1 && sensitivity <= 10) config.sound.sensitivity = sensitivity;
  if (typeof sound.output === "string") config.sound.output = sound.output.slice(0, 200);
  writeConfig();
  if (config.sound.enabled) {
    if (appliedState !== "idle") setDesired("idle", { force: true });
    startSoundListener();
  }
  // Turned off while lit: they go back to how they were.
  if (!config.enabled && appliedState !== "idle") setDesired("idle", { force: true });
  return goveeStatus();
};

const goveeRequest = async (path, { method = "GET", body, apiKey = config.apiKey } = {}) => {
  if (!apiKey) throw new Error("Falta la API key de Govee");
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: { "Govee-API-Key": apiKey, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || (data.code !== undefined && data.code !== 200)) {
    throw new Error(response.status === 401 ? "Govee no aceptó la API key" : `Govee respondió ${data.msg ?? data.message ?? response.status}`);
  }
  return data;
};

/** Every light on the account that takes a color, for picking which ones follow the sessions. */
export const listGoveeDevices = async () => {
  const data = await goveeRequest("/user/devices");
  return (data.data ?? [])
    .filter((device) => device.capabilities?.some((capability) => capability.instance === "colorRgb"))
    .map((device) => ({ sku: device.sku, device: device.device, name: device.deviceName || device.sku }));
};

const control = (light, type, instance, value) =>
  goveeRequest("/device/control", {
    method: "POST",
    body: { requestId: `ws-${Date.now()}`, payload: { sku: light.sku, device: light.device, capability: { type: `devices.capabilities.${type}`, instance, value } } },
  });

// Each light's scenes, asked once per run of the server: the catalog only changes with Govee's firmware.
const scenesByDevice = new Map();
const scenesOf = async (light) => {
  if (!scenesByDevice.has(light.device)) {
    const data = await goveeRequest("/device/scenes", { method: "POST", body: { requestId: `ws-${Date.now()}`, payload: { sku: light.sku, device: light.device } } });
    const options = data.payload?.capabilities?.find((capability) => capability.instance === "lightScene")?.parameters?.options ?? [];
    scenesByDevice.set(light.device, options);
  }
  return scenesByDevice.get(light.device);
};

/** The effects Ajustes offers: every scene of the chosen lights, and in how many of them it exists. */
export const listGoveeEffects = async () => {
  const counts = new Map();
  const results = await Promise.allSettled(config.devices.map(scenesOf));
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const name of new Set(result.value.map((scene) => scene.name))) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return { lights: config.devices.length, effects: [...counts].map(([name, lights]) => ({ name, lights })).sort((a, b) => b.lights - a.lights || a.name.localeCompare(b.name)) };
};

const hexToRgbNumber = (hex) => Number.parseInt(hex.slice(1), 16);
const setColor = (light, hex) => control(light, "color_setting", "colorRgb", hexToRgbNumber(hex));
const setBrightness = (light, value) => control(light, "range", "brightness", value);
const setPower = (light, isOn) => control(light, "on_off", "powerSwitch", isOn ? 1 : 0);

// The state's effect on a light that has it, its color on one that doesn't. Returns whether it played an effect.
const showState = async (light, state) => {
  const effect = config.effects[state];
  const scene = effect ? (await scenesOf(light).catch(() => [])).find((option) => option.name === effect) : null;
  if (scene) await control(light, "dynamic_scene", "lightScene", scene.value);
  else await setColor(light, config.colors[state]);
  return Boolean(scene);
};

const readLight = async (light) => {
  const data = await goveeRequest("/device/state", { method: "POST", body: { requestId: `ws-${Date.now()}`, payload: { sku: light.sku, device: light.device } } });
  const value = (instance) => data.payload?.capabilities?.find((capability) => capability.instance === instance)?.state?.value;
  return { online: value("online") !== false, power: value("powerSwitch"), brightness: value("brightness"), colorRgb: value("colorRgb"), colorTemperatureK: value("colorTemperatureK") };
};

/** One light as the Govee app shows it: online, on or off, brightness and the color it has now. */
export const readGoveeLight = (light) => readLight(light);

export const setGoveePower = async (light, isOn) => {
  await setPower(light, isOn);
  return readLight(light);
};

// Workspaces' own modes, on top of each light's Govee scenes. A scene is used when the light has it, the color otherwise.
const DEFAULT_PRESETS = [
  { id: "chill", name: "Chill", color: "#ff8a3d", brightness: 12 },
  { id: "gaming", name: "Gaming", color: "#7b2cff", brightness: 75 },
  { id: "lectura", name: "Lectura", kelvin: 4500, brightness: 85 },
  { id: "cine", name: "Cine", color: "#1f3bff", brightness: 8 },
  { id: "fiesta", name: "Fiesta", scene: "Party", color: "#ff1aa8", brightness: 100 },
];

const PRESETS_MAX = 24;

/** Edited in Ajustes: an id, a name, a color or white (kelvin) or a Govee scene, and a brightness. */
const cleanPreset = (preset, index) => {
  const brightness = Number(preset.brightness);
  const kelvin = Number(preset.kelvin);
  const name = String(preset.name ?? "").trim().slice(0, 40) || `Modo ${index + 1}`;
  return {
    id: String(preset.id ?? "").trim().slice(0, 40) || `modo-${Date.now().toString(36)}-${index}`,
    name,
    ...(HEX_COLOR.test(String(preset.color)) ? { color: String(preset.color).toLowerCase() } : {}),
    ...(Number.isInteger(kelvin) && kelvin >= 2000 && kelvin <= 9000 ? { kelvin } : {}),
    ...(typeof preset.scene === "string" && preset.scene.trim() ? { scene: preset.scene.trim().slice(0, 120) } : {}),
    brightness: Number.isInteger(brightness) && brightness >= 1 && brightness <= 100 ? brightness : 50,
    ...(Number.isInteger(Number(preset.screens)) && Number(preset.screens) >= 0 && Number(preset.screens) <= 100 && preset.screens !== null && preset.screens !== "" ? { screens: Number(preset.screens) } : {}),
  };
};

export const goveePresets = () => config.presets ?? DEFAULT_PRESETS;

export const saveGoveePresets = (presets) => {
  if (!Array.isArray(presets)) throw new Error("Lista de modos inválida");
  config.presets = presets.slice(0, PRESETS_MAX).map(cleanPreset);
  writeConfig();
  return config.presets;
};

export const resetGoveePresets = () => {
  delete config.presets;
  writeConfig();
  return DEFAULT_PRESETS;
};

const applyPreset = async (light, preset) => {
  const scene = preset.scene ? (await scenesOf(light).catch(() => [])).find((option) => option.name === preset.scene) : null;
  if (scene) await control(light, "dynamic_scene", "lightScene", scene.value);
  else if (preset.kelvin) await control(light, "color_setting", "colorTemperatureK", preset.kelvin);
  else await setColor(light, preset.color ?? "#ffffff");
  await setBrightness(light, preset.brightness);
};

/** «Todas»: one mode on every light that follows Workspaces; the ones offline are skipped, not an error. */
export const applyGoveePresetToAll = async (presetId) => {
  const preset = goveePresets().find((option) => option.id === presetId);
  if (!preset) throw new Error("Modo desconocido");
  const results = await Promise.allSettled(config.devices.map((light) => applyPreset(light, preset)));
  return { applied: results.filter((result) => result.status === "fulfilled").length, total: results.length };
};

/** A change from its card in Ajustes: one of the modes, a color, brightness or a scene, like in the app. */
export const changeGoveeLight = async (light, change) => {
  const preset = goveePresets().find((option) => option.id === change.preset);
  if (preset) await applyPreset(light, preset);
  if (HEX_COLOR.test(String(change.color))) await setColor(light, String(change.color));
  const brightness = Number(change.brightness);
  if (Number.isInteger(brightness) && brightness >= 1 && brightness <= 100) await setBrightness(light, brightness);
  if (typeof change.scene === "string" && change.scene) {
    const scene = (await scenesOf(light)).find((option) => option.name === change.scene);
    if (!scene) throw new Error("Esa luz no tiene ese modo");
    await control(light, "dynamic_scene", "lightScene", scene.value);
  }
  return readLight(light);
};

export const listGoveeLightScenes = async (light) => (await scenesOf(light)).map((scene) => scene.name);

// A scene or music mode can't be read back, so those come back as the plain color or white they had underneath.
const restoreLight = async (light, saved) => {
  if (!saved) return;
  if (saved.colorRgb) await setColor(light, `#${Number(saved.colorRgb).toString(16).padStart(6, "0")}`);
  else if (saved.colorTemperatureK) await control(light, "color_setting", "colorTemperatureK", saved.colorTemperatureK);
  if (typeof saved.brightness === "number" && saved.brightness > 0) await setBrightness(light, saved.brightness);
  if (saved.power === 0) await setPower(light, false);
};

const eachLight = async (task) => {
  const results = await Promise.allSettled(config.devices.map(task));
  const failed = results.find((result) => result.status === "rejected");
  lastError = failed ? failed.reason?.message ?? String(failed.reason) : null;
  if (failed) console.warn(`[govee] ${lastError}`);
};

// ── Following the sessions ──────────────────────────────────────────────────────────────────────
// One state at a time, applied in order: the lights only ever get the latest one, and a pulse or the green moment
// stops as soon as something newer arrives.

const savedLights = new Map();
let appliedState = "idle";
let desiredState = "idle";
let lastError = null;
let isApplying = false;
let finishedTimer = null;

const wait = (milliseconds) => new Promise((resolveWait) => setTimeout(resolveWait, milliseconds));
const isStale = (state) => desiredState !== state;

const applyState = async (state) => {
  if (state !== "idle" && appliedState === "idle") {
    await eachLight(async (light) => savedLights.set(light.device, await readLight(light)));
  }
  if (state === "idle") {
    await eachLight((light) => restoreLight(light, savedLights.get(light.device)));
    savedLights.clear();
  } else if (state === "attention" && !config.effects.attention) {
    await eachLight((light) => setColor(light, config.colors.attention));
    for (let pulse = 0; pulse < PULSE_COUNT && !isStale(state); pulse += 1) {
      await eachLight((light) => setBrightness(light, PULSE_HIGH_BRIGHTNESS));
      await wait(PULSE_MS);
      if (isStale(state)) break;
      await eachLight((light) => setBrightness(light, PULSE_LOW_BRIGHTNESS));
      await wait(PULSE_MS);
    }
    if (!isStale(state)) await eachLight((light) => setBrightness(light, config.brightness));
  } else {
    await eachLight(async (light) => {
      await showState(light, state);
      await setBrightness(light, config.brightness);
    });
  }
  appliedState = state;
};

const pump = async () => {
  if (isApplying) return;
  isApplying = true;
  try {
    while (appliedState !== desiredState) await applyState(desiredState);
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
  } finally {
    isApplying = false;
  }
};

const setDesired = (state, { force = false } = {}) => {
  if (!LIGHT_STATES.includes(state)) return;
  if (!force && (!config.enabled || !config.apiKey || !config.devices.length)) return;
  clearTimeout(finishedTimer);
  desiredState = state;
  if (state === "finished") {
    finishedTimer = setTimeout(() => {
      if (desiredState === "finished") setDesired("idle", { force: true });
    }, config.effects.finished ? FINISHED_EFFECT_HOLD_MS : FINISHED_HOLD_MS);
  }
  void pump();
};

/**
 * Called with every "run" event and the runs still alive: waiting on you beats working, working beats the green moment
 * of one that just finished, and nothing alive is "back to normal".
 */
export const followRuns = (run, liveRuns) => {
  // The same lights can't flash with a game and follow the sessions at once: the game wins while it's on.
  if (config.sound.enabled) return;
  const states = liveRuns.map((liveRun) => liveRun.state);
  if (states.includes("approval")) return setDesired("attention");
  if (states.includes("working")) return setDesired("working");
  if (run.state === "finished") return setDesired("finished");
  // Another quiet event during the green moment doesn't cut it short.
  if (desiredState !== "finished") setDesired("idle");
};

/** Ajustes → «Probar»: shows one state on the lights for a moment and then puts them back. */
export const testGovee = async (state) => {
  if (!["working", "attention", "finished"].includes(state)) throw new Error("Estado desconocido");
  if (!config.apiKey || !config.devices.length) throw new Error("Primero guarda la key y elige al menos una luz");
  setDesired(state, { force: true });
  if (state !== "finished") {
    clearTimeout(finishedTimer);
    finishedTimer = setTimeout(() => setDesired("idle", { force: true }), FINISHED_HOLD_MS + PULSE_COUNT * PULSE_MS * 2);
  }
  return goveeStatus();
};

/** Checks a key before saving it, so a typo shows up in Ajustes and not as lights that never move. */
export const checkGoveeKey = async (apiKey) => {
  await goveeRequest("/user/devices", { apiKey: apiKey.trim() });
  return true;
};

// ── Reaccionar al sonido ────────────────────────────────────────────────────────────────────────
// govee-sound.py runs on Windows (WSL hears neither Windows' audio nor the LAN's multicast). It asks /api/govee/sound
// every couple of seconds, so turning the switch off is enough to stop it: it puts the lights back and exits.

let soundProcess = null;
let soundListener = null;
let soundError = null;

export const findWindowsSoundDirectory = () => {
  if (IS_WINDOWS) {
    const directory = join(homedir(), ".govee-sound");
    return existsSync(join(directory, "venv", "Scripts", "python.exe")) ? { directory, windowsDirectory: directory } : null;
  }
  try {
    for (const user of readdirSync("/mnt/c/Users")) {
      const directory = join("/mnt/c/Users", user, ".govee-sound");
      if (existsSync(join(directory, "venv", "Scripts", "python.exe"))) return { directory, windowsDirectory: `C:\\Users\\${user}\\.govee-sound` };
    }
  } catch {}
  return null;
};

export const startSoundListener = () => {
  if (soundProcess) return;
  const target = findWindowsSoundDirectory();
  if (!target) {
    soundError = "Falta preparar Python en Windows (ver govee-sound.py)";
    return;
  }
  soundError = null;
  copyFileSync(SOUND_SCRIPT, join(target.directory, "govee-sound.py"));
  soundProcess = spawn(join(target.directory, "venv", "Scripts", "python.exe"), [`${target.windowsDirectory}\\govee-sound.py`], { stdio: ["ignore", "ignore", "pipe"] });
  let errorText = "";
  soundProcess.stderr.on("data", (chunk) => (errorText = `${errorText}${chunk}`.slice(-600)));
  soundProcess.on("exit", (code) => {
    soundProcess = null;
    soundListener = null;
    if (code) {
      soundError = errorText.trim().split("\n").at(-1) || `Se cerró (código ${code})`;
      console.warn(`[govee] sonido: ${errorText.trim()}`);
    }
    // Switched off and on again while it was still closing.
    else if (config.sound.enabled) startSoundListener();
  });
};

/** What govee-sound.py reads every couple of seconds. */
export const goveeSoundConfig = () => ({ enabled: config.sound.enabled, color: config.sound.color, sensitivity: config.sound.sensitivity, output: config.sound.output, devices: config.devices });

export const reportSoundListener = (report) => {
  soundListener = { output: String(report.device ?? ""), outputs: Array.isArray(report.outputs) ? report.outputs.map(String) : (soundListener?.outputs ?? []), lan: Array.isArray(report.lan) ? report.lan.map(String) : [], found: Number(report.found) || 0, at: Date.now() };
};

if (config.sound.enabled) startSoundListener();
