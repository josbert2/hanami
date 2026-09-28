import { signal } from "@preact/signals";
import { RECORDING_WORKSPACE_KEY, WORKSPACES_ENDPOINT } from "~web/constants";
import { buildLensApiUrl } from "./build-lens-api-url";
import { readLocalStorage, saveLocalStorage } from "./helpers";

interface WorkspacesResponse {
  workspaces?: Array<string>;
  error?: string;
}

export const signalActiveWorkspace = /* @__PURE__ */ signal<string>(
  readLocalStorage<string>(RECORDING_WORKSPACE_KEY) ?? "",
);

export const setActiveWorkspace = (workspaceName: string) => {
  signalActiveWorkspace.value = workspaceName;
  saveLocalStorage(RECORDING_WORKSPACE_KEY, workspaceName);
};

export const fetchWorkspaces = async () => {
  const response = await fetch(buildLensApiUrl(WORKSPACES_ENDPOINT));
  const workspacesResponse: WorkspacesResponse = await response.json();
  return workspacesResponse.workspaces ?? [];
};

export const createWorkspace = async (workspaceName: string) => {
  const response = await fetch(buildLensApiUrl(WORKSPACES_ENDPOINT), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nombre: workspaceName }),
  });
  const workspacesResponse: WorkspacesResponse = await response.json();
  if (!response.ok) throw new Error(workspacesResponse.error ?? "No se pudo crear el espacio");
  setActiveWorkspace(workspaceName);
  return workspacesResponse.workspaces ?? [];
};

export const buildWorkspaceQuery = () =>
  signalActiveWorkspace.value ? `&espacio=${encodeURIComponent(signalActiveWorkspace.value)}` : "";
