import { QuestionCard } from "./question-card";
import type { ThreadPermission } from "./thread-types";

interface QuestionDockProps {
  questions: ThreadPermission[];
  onSubmit: (permissionId: string, answers: Record<string, string>) => void;
  onDismiss: (permissionId: string) => void;
}

// Claude's questions live above the composer, outside #messages, so each card keeps its own step, picks and text.
export const QuestionDock = ({ questions, onSubmit, onDismiss }: QuestionDockProps) => (
  <div className="question-dock" id="question-dock" hidden={!questions.length}>
    {questions.map((permission) => (
      <QuestionCard key={permission.id} permission={permission} onSubmit={onSubmit} onDismiss={onDismiss} />
    ))}
  </div>
);
