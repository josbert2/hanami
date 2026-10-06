import { useParams } from "@tanstack/react-router";
import { isView, type View } from "@/views";

export const useCurrentView = (): View => {
  const params = useParams({ strict: false });
  return params.view && isView(params.view) ? params.view : "workspaces";
};
