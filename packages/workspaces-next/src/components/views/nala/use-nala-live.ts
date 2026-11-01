import { useEffect, useState } from "react";
import { NALA_LIVE_POLL_MS } from "@/constants";
import type { NalaSnapshot } from "@/components/nala/nala-types";
import { readNalaSnapshot } from "@/utils/read-nala-snapshot";

export const useNalaLive = () => {
  const [snapshot, setSnapshot] = useState<NalaSnapshot | null>(readNalaSnapshot);
  useEffect(() => {
    const timer = window.setInterval(() => setSnapshot(readNalaSnapshot()), NALA_LIVE_POLL_MS);
    return () => window.clearInterval(timer);
  }, []);
  return snapshot;
};
