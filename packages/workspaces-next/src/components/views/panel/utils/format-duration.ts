import { MS_PER_SECOND, SECONDS_PER_MINUTE } from "../panel-constants";

export const formatDuration = (milliseconds: number) => {
  const seconds = Math.max(0, Math.round(milliseconds / MS_PER_SECOND));
  return seconds < SECONDS_PER_MINUTE ? `0:${String(seconds).padStart(2, "0")}` : `${Math.floor(seconds / SECONDS_PER_MINUTE)}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, "0")}`;
};
