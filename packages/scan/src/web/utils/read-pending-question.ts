import { type AgentationAnnotation, isCompletedAnnotation } from "./agentation-server";

// The agent asked something in the thread and nobody answered yet: the work is waiting on the user.
export const readPendingQuestion = (annotation: AgentationAnnotation) => {
  const lastMessage = annotation.thread?.at(-1);
  return lastMessage?.role === "agent" && !isCompletedAnnotation(annotation) ? (lastMessage.content ?? "") : "";
};
