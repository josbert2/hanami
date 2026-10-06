import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import type { View } from "@/views";

export const useGoToView = () => {
  const navigate = useNavigate();
  return useCallback((view: View) => (view === "workspaces" ? navigate({ to: "/" }) : navigate({ to: "/$view", params: { view } })), [navigate]);
};
