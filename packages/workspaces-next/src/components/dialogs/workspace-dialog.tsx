import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { composerConfigQuery } from "@/components/composer/composer-queries";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { INSPECT_DEBOUNCE_MS } from "./dialogs-constants";
import { fetchListing, inspectPath, settingsQuery } from "./dialogs-queries";
import { useDialogsStore } from "./dialogs-store";
import type { BrowseListing, InspectState } from "./dialogs-types";
import { FolderBrowser } from "./folder-browser";
import { OptionCards } from "./option-cards";
import { RulesEditor } from "./rules-editor";
import { useModal } from "./use-modal";

const NewWorkspaceForm = ({ onDone }: { onDone: () => void }) => {
  const queryClient = useQueryClient();
  const config = useQuery(composerConfigQuery);
  const settings = useQuery(settingsQuery);
  const workspaces = useQuery(workspacesQuery);
  const openWorkspace = useOpenWorkspace();
  const defaults = settings.data?.defaults ?? {};
  const [path, setPath] = useState("");
  const [name, setName] = useState("");
  const [group, setGroup] = useState("");
  const [chosenModel, setModel] = useState<string | null>(null);
  const [chosenAccess, setAccess] = useState<string | null>(null);
  const [chosenRules, setRules] = useState<string[] | null>(null);
  const model = chosenModel ?? defaults.model ?? config.data?.models[0]?.id ?? "";
  const access = chosenAccess ?? defaults.access ?? "ask";
  const rules = chosenRules ?? defaults.rules ?? [];
  const [inspect, setInspect] = useState<InspectState>({ kind: "idle" });
  const [isBrowserOpen, setIsBrowserOpen] = useState(false);
  const [listing, setListing] = useState<BrowseListing | null>(null);
  const inspectTimerRef = useRef(0);
  const pathRef = useRef<HTMLInputElement>(null);

  useEffect(() => pathRef.current?.focus(), []);
  useEffect(() => () => window.clearTimeout(inspectTimerRef.current), []);

  const inspectSoon = useCallback((nextPath: string) => {
    window.clearTimeout(inspectTimerRef.current);
    inspectTimerRef.current = window.setTimeout(() => {
      const trimmed = nextPath.trim();
      if (!trimmed) return;
      inspectPath(trimmed).then(
        (inspection) => setInspect({ kind: "found", inspection }),
        () => setInspect({ kind: "error", message: "Esa carpeta no existe" }),
      );
    }, INSPECT_DEBOUNCE_MS);
  }, []);

  const browse = useCallback(
    async (target: string) => {
      const nextListing = await fetchListing(target);
      if (!nextListing) return;
      setListing(nextListing);
      setPath(nextListing.display);
      inspectSoon(nextListing.display);
    },
    [inspectSoon],
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const placeholderName = inspect.kind === "found" ? inspect.inspection.name : "erp";
    try {
      const workspace = await sendJson<Workspace>("/workspaces", "POST", { path, name: name || placeholderName, group, model, access, rules });
      queryClient.setQueryData(workspacesQuery.queryKey, (current) => [...(current ?? []), workspace]);
      onDone();
      void openWorkspace(workspace.id);
    } catch (error) {
      setInspect({ kind: "error", message: error instanceof Error ? error.message : String(error) });
    }
  };

  const groups = [...new Set((workspaces.data ?? []).map((workspace) => workspace.group).filter(Boolean))];
  return (
    <form method="dialog" id="workspace-form" onSubmit={(event) => void submit(event)}>
      <div className="wsd-head">
        <h1>Nuevo workspace</h1>
        <p className="muted">Una carpeta de proyecto con sus propias sesiones de Claude.</p>
      </div>
      <div className="wsd-cols">
        <section className="wsd-col">
          <span className="wsd-sec">El proyecto</span>
          <label htmlFor="ws-path">Carpeta</label>
          <div className="row">
            <input
              ref={pathRef}
              id="ws-path"
              className="mono"
              placeholder="~/dev/erp"
              autoComplete="off"
              required
              value={path}
              onChange={(event) => {
                setPath(event.target.value);
                inspectSoon(event.target.value);
              }}
            />
            <button
              type="button"
              className="ghost"
              id="ws-browse-toggle"
              onClick={() => {
                setIsBrowserOpen(!isBrowserOpen);
                if (!isBrowserOpen) void browse(path.trim() || "~");
              }}
            >
              Explorar
            </button>
          </div>
          <div className="browser" id="ws-browser" hidden={!isBrowserOpen}>
            {isBrowserOpen && listing ? <FolderBrowser listing={listing} onBrowse={(target) => void browse(target)} /> : null}
          </div>
          <div className="detected" id="ws-detected" style={inspect.kind === "error" ? { color: "var(--red-text)" } : undefined}>
            {inspect.kind === "error" ? inspect.message : null}
            {inspect.kind === "found" ? (
              <>
                <span className={inspect.inspection.git ? "wsd-tag is-ok" : "wsd-tag"}>{inspect.inspection.git ? `Git · ${inspect.inspection.git.branch}` : "Sin git"}</span>
                {inspect.inspection.stack.map((item) => (
                  <span key={item} className="wsd-tag">
                    {item}
                  </span>
                ))}
              </>
            ) : null}
          </div>
          <div className="wsd-two">
            <div className="grow">
              <label htmlFor="ws-name">Nombre</label>
              <input id="ws-name" placeholder={inspect.kind === "found" ? inspect.inspection.name : "erp"} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className="grow">
              <label htmlFor="ws-group">Grupo</label>
              <input id="ws-group" placeholder="Trabajo" autoComplete="off" list="ws-groups" value={group} onChange={(event) => setGroup(event.target.value)} />
            </div>
          </div>
          <datalist id="ws-groups">
            {groups.map((candidate) => (
              <option key={candidate} value={candidate}></option>
            ))}
          </datalist>
          <label>
            Reglas <span className="label-hint">Claude las cumple en cada sesión</span>
          </label>
          {settings.isPending ? <div className="rules-editor" id="ws-rules" /> : <RulesEditor id="ws-rules" initialRules={defaults.rules ?? []} onCommit={setRules} />}
        </section>
        <section className="wsd-col wsd-split">
          <span className="wsd-sec">Cómo trabaja Claude</span>
          <label>Modelo</label>
          <OptionCards selectId="ws-model" kind="model" label="Modelo" className="wsd-models" options={config.data?.models ?? []} value={model} onChange={setModel} />
          <label>Acceso</label>
          <OptionCards selectId="ws-access" kind="access" label="Acceso" className="wsd-access" options={config.data?.access ?? []} value={access} onChange={setAccess} />
        </section>
      </div>
      <div className="dialog-actions">
        <span className="wsd-hint">Lo puedes cambiar después en la configuración del workspace</span>
        <button type="button" className="ghost" id="ws-cancel" onClick={onDone}>
          Cancelar
        </button>
        <button type="submit" className="primary">
          Crear workspace
        </button>
      </div>
    </form>
  );
};

export const WorkspaceDialog = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = useDialogsStore((store) => store.isNewWorkspaceOpen);
  const close = useDialogsStore((store) => store.closeNewWorkspace);
  useModal(dialogRef, isOpen, close);
  return createPortal(
    <dialog className="modal" id="workspace-dialog" ref={dialogRef}>
      {isOpen ? <NewWorkspaceForm onDone={close} /> : null}
    </dialog>,
    document.body,
  );
};
