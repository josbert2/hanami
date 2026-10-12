let sharedContext: AudioContext | null = null;

export const audioContext = () => {
  sharedContext ??= new AudioContext();
  return sharedContext;
};
