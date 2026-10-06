import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { currentWorkspaceId } from "./utils/current-workspace-id";

export const useAgentsWorkspaceId = () => currentWorkspaceId(useCurrentWorkspaceId());
