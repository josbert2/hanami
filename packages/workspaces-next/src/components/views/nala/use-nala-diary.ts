import { useEffect, useState } from "react";
import { NALA_DIARY_KEY, NALA_TOTALS_KEY } from "@/constants";
import type { NalaDiaryEntry, NalaTotals } from "@/components/nala/nala-types";
import { readStoredJson } from "@/utils/read-stored-json";

const readDiary = () => readStoredJson<NalaDiaryEntry[]>(NALA_DIARY_KEY, []);
const readTotals = () => readStoredJson<NalaTotals>(NALA_TOTALS_KEY, {});

// Her engine writes from the corner iframe, another document of this origin, so each write arrives as a storage event.
export const useNalaDiary = () => {
  const [diary, setDiary] = useState(readDiary);
  const [totals, setTotals] = useState(readTotals);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === NALA_DIARY_KEY) setDiary(readDiary());
      if (event.key === NALA_TOTALS_KEY) setTotals(readTotals());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return { diary, totals };
};
