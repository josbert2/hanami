interface RunLike {
  state?: string;
  activity?: string;
}

const SUBAGENT_ACTIVITY = /^(?:preparando: )?delegando/i;
const FINISHED_KEYS: Record<string, string> = { finished: "done", error: "error", rest: "idle" };

// A run's state in Estados terms: a subagent is a run whose step is the Agent/Task tool.
export const stateKeyOf = (runState: string, run: RunLike | null | undefined, attention: string | null | undefined) => {
  if (runState === "approval") return attention === "question" ? "question" : "approval";
  if (runState === "working") return run?.state === "working" && SUBAGENT_ACTIVITY.test(run.activity ?? "") ? "subagent" : "working";
  return FINISHED_KEYS[runState] ?? null;
};
