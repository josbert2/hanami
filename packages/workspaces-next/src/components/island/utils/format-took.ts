import { MS_PER_MINUTE } from "../island-constants";

// "42 s", "3 min", "3 min 12 s".
export const formatTook = (milliseconds: number) => {
  const minutes = Math.floor(milliseconds / MS_PER_MINUTE);
  const seconds = Math.round((milliseconds % MS_PER_MINUTE) / 1000);
  return minutes ? `${minutes} min${seconds ? ` ${seconds} s` : ""}` : `${seconds} s`;
};
