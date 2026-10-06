import { readStoredText } from "@/utils/read-stored-text";
import { CURRENT_WORKSPACE_KEY } from "../agents-constants";

export const currentWorkspaceId = (routeWorkspaceId: string | null) =>
  routeWorkspaceId ?? readStoredText(CURRENT_WORKSPACE_KEY);
