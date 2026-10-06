import { useEffect, useRef } from "react";
import type { LiveEvent } from "@/api/types";
import { subscribeLiveEvent } from "./live-events";

export const useLiveEvent = (type: string, onEvent: (event: LiveEvent) => void) => {
  const latestHandler = useRef(onEvent);
  useEffect(() => {
    latestHandler.current = onEvent;
  });
  useEffect(() => subscribeLiveEvent(type, (event) => latestHandler.current(event)), [type]);
};
