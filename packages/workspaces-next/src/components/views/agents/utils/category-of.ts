import { CATEGORY_OF, FALLBACK_CATEGORY } from "../agents-constants";
import type { Agent } from "../agents-types";

export const categoryOf = (agent: Agent) =>
  agent.category || CATEGORY_OF[agent.id] || FALLBACK_CATEGORY;
