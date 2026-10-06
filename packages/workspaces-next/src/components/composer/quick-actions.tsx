import { QUICK_ACTIONS } from "./composer-constants";

interface QuickActionsProps {
  isHidden: boolean;
  onPick: (prompt: string) => void;
}

export const QuickActions = ({ isHidden, onPick }: QuickActionsProps) => (
  <div className="quick-actions" id="quick-actions" hidden={isHidden}>
    {QUICK_ACTIONS.map((action, actionIndex) => (
      <button type="button" key={action.label} data-quick={actionIndex} onClick={() => onPick(action.prompt)}>
        {action.label}
      </button>
    ))}
  </div>
);
