import { useEffect, useState } from "react";
import { CLOCK_TICK_MS } from "@/constants";

export const useNow = (tickMs = CLOCK_TICK_MS) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), tickMs);
    return () => window.clearInterval(timer);
  }, [tickMs]);
  return now;
};
