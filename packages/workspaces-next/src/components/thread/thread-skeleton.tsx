const ASSISTANT_LINES = [
  ["92%", "84%", "60%"],
  ["88%", "70%"],
];

// While a session's transcript is on its way: the shape of a conversation (your message, the answer) instead of the
// previous session frozen on screen.
export const ThreadSkeleton = () => (
  <div className="flex flex-col gap-[28px] animate-[fade-in_200ms_ease-out]" aria-busy="true" aria-label="Cargando sesión">
    {ASSISTANT_LINES.map((lines, turn) => (
      <div key={turn} className="flex flex-col gap-[18px] animate-pulse" style={{ animationDelay: `${turn * 120}ms` }}>
        <div className="self-end h-[40px] w-[min(320px,60%)] rounded-[16px] bg-[var(--tab-on)]" />
        <div className="flex w-full max-w-[720px] flex-col gap-[10px]">
          {lines.map((width, line) => (
            <div key={line} className="h-[12px] rounded-[6px] bg-[var(--card)]" style={{ width }} />
          ))}
        </div>
      </div>
    ))}
  </div>
);
