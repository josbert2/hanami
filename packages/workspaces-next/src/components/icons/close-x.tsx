// The one close "x" for every close/dismiss button: thin strokes in a 14px box, the color from the text.
export const CLOSE_X_PATHS = (
  <>
    <path d="M12.8521 1.52417L1.52384 12.8524" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M12.8521 12.8521L1.52384 1.52384" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </>
);

export const CloseX = ({ size = "0.75em" }: { size?: number | string }) => (
  <svg viewBox="0 0 14 14" width={size} height={size} fill="none" aria-hidden="true">
    {CLOSE_X_PATHS}
  </svg>
);
