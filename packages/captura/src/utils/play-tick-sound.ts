import { SOUND_VOLUME, TICK_SOUND_DURATION_S, TICK_SOUND_FREQUENCY_HZ } from "@/constants";
import { audioContext } from "@/utils/audio-context";

export const playTickSound = () => {
  const context = audioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = TICK_SOUND_FREQUENCY_HZ;
  gain.gain.setValueAtTime(SOUND_VOLUME, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + TICK_SOUND_DURATION_S);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + TICK_SOUND_DURATION_S);
};
