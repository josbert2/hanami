import { PINNED_GROUP } from "@/constants";

const GRIP_DOTS = [6, 12, 18].flatMap((y) => [9, 15].map((x) => ({ x, y })));

export const GroupHeader = ({ group, count, isExpanded, onToggle }: { group: string; count: number; isExpanded: boolean; onToggle: () => void }) => {
  const isPinned = group === PINNED_GROUP;
  return (
    <button type="button" className="group-header" data-group-toggle={group} aria-expanded={isExpanded} data-group-drag={isPinned ? undefined : group} aria-keyshortcuts={isPinned ? undefined : "Alt+ArrowUp Alt+ArrowDown"} onClick={onToggle}>
      <span>
        {group} <em>({count})</em>
      </span>
      <i />
      {isPinned ? null : (
        <b className="group-grip" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="12" height="12">
            {GRIP_DOTS.map((dot) => (
              <circle key={`${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r="1.4" />
            ))}
          </svg>
        </b>
      )}
      <svg viewBox="0 0 24 24" width="12" height="12">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );
};
