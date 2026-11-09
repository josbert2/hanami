// /goal (Codex's goal extension, codex-rs/ext/goal/templates/goals/continuation.md): Claude keeps working until it has
// checked that the goal is met. When it tries to stop without saying so, the Stop hook sends it back with a
// continuation, a few times at most; «Tope por pedido» (maxBudgetUsd) still caps what it spends.
const GOAL_PATTERN = /^\s*\/goal\b/i;
const DONE_MARK = "META CUMPLIDA";
const BLOCKED_MARK = "META BLOQUEADA";
export const GOAL_MAX_CONTINUATIONS = 4;

export const isGoalText = (text) => GOAL_PATTERN.test(String(text ?? ""));

export const goalOf = (text) => String(text ?? "").replace(GOAL_PATTERN, "").trim();

export const goalPrompt = (text) => `Meta: ${goalOf(text)}

Trabaja hasta cumplirla y comprobarla de verdad: corre los tests, el build o el comando que corresponda, o mira el resultado, según lo que pida la meta. No te detengas en un plan ni en un avance parcial.
- Cuando esté cumplida y comprobada, termina tu último mensaje con una línea que diga exactamente «${DONE_MARK}» y, antes, cómo lo comprobaste.
- Si no se puede (falta un dato, un permiso o una decisión mía), termina con «${BLOCKED_MARK}: <motivo>».`;

const continuation = (goal, round) => `Todavía no confirmaste la meta (vuelta ${round} de ${GOAL_MAX_CONTINUATIONS}): ${goal}

Revisa qué falta contra la meta, hazlo y compruébalo. Termina con «${DONE_MARK}» solo si lo comprobaste, o con «${BLOCKED_MARK}: <motivo>» si no se puede seguir.`;

// The Stop hook: `getRun` returns the live run (a warm session hands the hook to the next run of the same process).
export const goalStopHook = (getRun) => async (hookInput) => {
  const run = getRun();
  if (!run?.goal) return { continue: true };
  const last = String(hookInput?.last_assistant_message ?? "");
  const isSettled = last.includes(DONE_MARK) || last.includes(BLOCKED_MARK);
  if (isSettled || run.goalRounds >= GOAL_MAX_CONTINUATIONS) return { continue: true };
  run.goalRounds = (run.goalRounds ?? 0) + 1;
  return { decision: "block", reason: continuation(run.goal, run.goalRounds) };
};
