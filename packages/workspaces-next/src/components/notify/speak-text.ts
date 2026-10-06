import { SPOKEN_TEXT_MAX_CHARS } from "./notify-constants";
import type { AgentVoice } from "./notify-types";

export const speakText = (text: string, profile: AgentVoice) => {
  if (!window.speechSynthesis || profile.voice === "off") return;
  const clean = text
    .replace(/```[\s\S]*?```/g, " (código) ")
    .replace(/[`*_#>|[\]()]/g, " ")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, SPOKEN_TEXT_MAX_CHARS);
  if (!clean) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = profile.voiceRate || 1;
  const voice = speechSynthesis.getVoices().find((candidate) => candidate.name === profile.voice);
  if (voice) utterance.voice = voice;
  else utterance.lang = profile.language && profile.language !== "auto" ? profile.language : "es";
  speechSynthesis.speak(utterance);
};
