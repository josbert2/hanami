import { SHUTTER_SOUND_DURATION_S, SOUND_VOLUME } from "@/constants";
import { audioContext } from "@/utils/audio-context";

const SHUTTER_CLICK_DELAYS_S = [0, 0.075];
const SHUTTER_FILTER_FREQUENCY_HZ = 2400;

export const playShutterSound = () => {
  const context = audioContext();
  const sampleCount = Math.floor(context.sampleRate * SHUTTER_SOUND_DURATION_S);
  const noiseBuffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) {
    samples[sampleIndex] = (Math.random() * 2 - 1) * (1 - sampleIndex / sampleCount) ** 3;
  }
  for (const delaySeconds of SHUTTER_CLICK_DELAYS_S) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = "bandpass";
    filter.frequency.value = SHUTTER_FILTER_FREQUENCY_HZ;
    gain.gain.value = SOUND_VOLUME;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(context.currentTime + delaySeconds);
  }
};
