import { useThreadLiveEvents } from "./use-thread-live-events";

// The thread's live events are listened to for the whole app, not only while the thread is on screen: a run that keeps
// working while you're in another view (Ajustes, Fondos…) is up to date when you come back.
export const ThreadLiveBridge = () => {
  useThreadLiveEvents();
  return null;
};
