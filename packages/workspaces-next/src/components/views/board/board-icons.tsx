import { CLOSE_X_PATHS } from "@/components/icons/close-x";
export const CrossIcon = ({ sizePx }: { sizePx: number }) => (
  <svg fill="none" viewBox="0 0 14 14" width={sizePx} height={sizePx}>
    {CLOSE_X_PATHS}
  </svg>
);

export const RefreshIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path>
    <path d="M21 3v5h-5"></path>
  </svg>
);
