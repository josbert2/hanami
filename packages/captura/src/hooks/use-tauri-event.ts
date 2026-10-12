import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";

export const useTauriEvent = <Payload,>(eventName: string, onEvent: (payload: Payload) => void) => {
  const latestHandler = useRef(onEvent);
  latestHandler.current = onEvent;
  useEffect(() => {
    const unlisten = listen<Payload>(eventName, (event) => latestHandler.current(event.payload));
    return () => {
      void unlisten.then((stopListening) => stopListening());
    };
  }, [eventName]);
};
