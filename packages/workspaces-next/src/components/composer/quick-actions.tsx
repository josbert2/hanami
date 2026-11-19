interface QuickActionsProps {
  actions: { label: string; prompt: string }[];
  isHidden: boolean;
  onPick: (prompt: string) => void;
}

export const QuickActions = ({ actions, isHidden, onPick }: QuickActionsProps) => (
  <div className="quick-actions" id="quick-actions" hidden={isHidden}>
    {actions.map((action, actionIndex) => (
      <button type="button" key={action.label} data-quick={actionIndex} onClick={() => onPick(action.prompt)}>
        {action.label}
      </button>
    ))}
  </div>
);
