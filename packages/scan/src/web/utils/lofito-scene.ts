import { computed, signal } from "@preact/signals";
import { type LofitoScene, LOFITO_SETS, findLofitoScene } from "./lofito-catalog";
import { readLocalStorage, saveLocalStorage } from "./helpers";

interface ScenePreferences {
  sceneId: string | null;
  isNight: boolean;
  hasWeather: boolean;
}

const SCENE_STORAGE_KEY = "react-scan-lofito-scene-v1";
const storedScene = readLocalStorage<ScenePreferences>(SCENE_STORAGE_KEY);

export const signalSceneId = /* @__PURE__ */ signal<string | null>(storedScene?.sceneId ?? null);
export const signalIsSceneNight = /* @__PURE__ */ signal(storedScene?.isNight ?? false);
export const signalSceneHasWeather = /* @__PURE__ */ signal(storedScene?.hasWeather ?? false);
export const signalCurrentScene = /* @__PURE__ */ computed(() =>
  findLofitoScene(signalSceneId.value),
);

const ALL_SCENES = LOFITO_SETS.flatMap((lofitoSet) => lofitoSet.scenes);

const saveScenePreferences = () =>
  saveLocalStorage<ScenePreferences>(SCENE_STORAGE_KEY, {
    sceneId: signalSceneId.value,
    isNight: signalIsSceneNight.value,
    hasWeather: signalSceneHasWeather.value,
  });

export const getSceneVideoUrl = (scene: LofitoScene, isNight: boolean, hasWeather: boolean) => {
  if (hasWeather && isNight) {
    return scene.weatherNightVideo ?? scene.weatherVideo ?? scene.nightVideo ?? scene.dayVideo;
  }
  if (hasWeather) return scene.weatherVideo ?? scene.dayVideo;
  if (isNight) return scene.nightVideo ?? scene.dayVideo;
  return scene.dayVideo;
};

export const selectScene = (sceneId: string | null) => {
  signalSceneId.value = sceneId;
  saveScenePreferences();
};

export const stepScene = (direction: 1 | -1) => {
  const currentIndex = ALL_SCENES.findIndex((scene) => scene.id === signalSceneId.value);
  const nextIndex = (currentIndex + direction + ALL_SCENES.length) % ALL_SCENES.length;
  selectScene(ALL_SCENES[nextIndex].id);
};

export const toggleSceneNight = () => {
  signalIsSceneNight.value = !signalIsSceneNight.value;
  saveScenePreferences();
};

export const toggleSceneWeather = () => {
  signalSceneHasWeather.value = !signalSceneHasWeather.value;
  saveScenePreferences();
};
