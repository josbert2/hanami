import { computed, signal } from "@preact/signals";
import { LOFITO_EFFECT_DEFAULT_LEVEL } from "~web/constants";
import { LOFITO_EFFECTS } from "./lofito-catalog";

export const signalEffectLevels = /* @__PURE__ */ signal<Record<string, number>>({});
export const signalAmbienceError = /* @__PURE__ */ signal<string | null>(null);
export const signalActiveEffectCount = /* @__PURE__ */ computed(
  () => Object.keys(signalEffectLevels.value).length,
);

const effectAudios = new Map<string, HTMLAudioElement>();

const getEffectAudio = (effectId: string) => {
  const existingAudio = effectAudios.get(effectId);
  if (existingAudio) return existingAudio;
  const effect = LOFITO_EFFECTS.find((lofitoEffect) => lofitoEffect.id === effectId);
  if (!effect) return null;
  const audio = new Audio(effect.url);
  audio.loop = true;
  audio.preload = "none";
  effectAudios.set(effectId, audio);
  return audio;
};

const removeLevel = (effectId: string) => {
  const { [effectId]: _removedLevel, ...remainingLevels } = signalEffectLevels.value;
  signalEffectLevels.value = remainingLevels;
};

const startEffect = (effectId: string, level: number) => {
  const audio = getEffectAudio(effectId);
  if (!audio) return;
  audio.volume = level;
  signalEffectLevels.value = { ...signalEffectLevels.value, [effectId]: level };
  audio.play().catch(() => {
    removeLevel(effectId);
    signalAmbienceError.value = "No se pudo reproducir el sonido. Toca otra vez.";
  });
};

const stopEffect = (effectId: string) => {
  effectAudios.get(effectId)?.pause();
  removeLevel(effectId);
};

export const toggleEffect = (effectId: string) => {
  signalAmbienceError.value = null;
  if (effectId in signalEffectLevels.value) stopEffect(effectId);
  else startEffect(effectId, LOFITO_EFFECT_DEFAULT_LEVEL);
};

export const setEffectLevel = (effectId: string, level: number) => {
  const audio = effectAudios.get(effectId);
  if (audio) audio.volume = level;
  signalEffectLevels.value = { ...signalEffectLevels.value, [effectId]: level };
};

export const stopAllEffects = () => {
  Object.keys(signalEffectLevels.value).forEach((effectId) => effectAudios.get(effectId)?.pause());
  signalEffectLevels.value = {};
};

export const playEffectMix = (effectIds: Array<string>) => {
  signalAmbienceError.value = null;
  stopAllEffects();
  effectIds.forEach((effectId) => startEffect(effectId, LOFITO_EFFECT_DEFAULT_LEVEL));
};
