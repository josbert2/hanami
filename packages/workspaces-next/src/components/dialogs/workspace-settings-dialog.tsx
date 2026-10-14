import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import { composerConfigQuery } from "@/components/composer/composer-queries";
import { describePickerOption } from "@/components/composer/picker-details";
import { CrownIcon } from "@/components/icons/status-icons";
import { Mochi } from "@/components/mochi/mochi";
import { sendJson, type EditableWorkspace, type WorkspaceChanges } from "@/components/sidebar/sidebar-api";
import { useSaveWorkspaceField } from "@/components/sidebar/use-save-workspace-field";
import { WORKSPACE_MOCHI_TINT } from "@/constants";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useFavicon } from "@/hooks/use-favicon";
import { mixWithWhite } from "@/utils/mix-with-white";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor, mochiOutfitsOf } from "@/utils/mochi-outfit-for";
import { CredentialsCard } from "./credentials-card";
import { DialogPicker } from "./dialog-picker";
import { CloseIcon } from "./dialog-icons";
import { EFFORT_LABELS, MOCHI_COLORS, MOCHI_MOODS, MOCHI_PREVIEW_PX, MOCHI_PREVIEW_RESOLUTION_PX, SAVED_FLASH_MS, WORKSPACE_PALETTE } from "./dialogs-constants";
import { useDialogsStore } from "./dialogs-store";
import { LensCard } from "./lens-card";
import { TabBackgroundCard } from "./tab-background-card";
import { MochiOutfitPicker } from "./mochi-outfit-picker";
import { RulesEditor } from "./rules-editor";
import { useModal } from "./use-modal";

type ModelField = "model" | "effort" | "access";

const MODEL_FIELDS: { field: ModelField; label: string; className: string }[] = [
  { field: "model", label: "Modelo", className: "wss-section select wss-wide" },
  { field: "effort", label: "Esfuerzo", className: "wss-section select" },
  { field: "access", label: "Acceso", className: "wss-section select" },
];

const letterOf = (workspace: EditableWorkspace) => workspace.name[0]?.toUpperCase() ?? "?";

const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => event.key === "Enter" && event.currentTarget.blur();

// Variante 3: Mochi big in a header tinted with the workspace color, then cards in a grid — Apariencia and
// Claude side by side, Lens and Reglas full width.
const SettingsContent = ({ workspace, focusDevUrl, onClose }: { workspace: EditableWorkspace; focusDevUrl: boolean; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const config = useQuery(composerConfigQuery);
  const workspaces = useQuery(workspacesQuery);
  const favicon = useFavicon(workspace.id);
  const { mutate: saveFieldNow } = useSaveWorkspaceField();
  const [nameDraft, setNameDraft] = useState(workspace.name);
  const [groupDraft, setGroupDraft] = useState(workspace.group ?? "");
  const [isSavedFlash, setIsSavedFlash] = useState<boolean | null>(null);
  const flashTimerRef = useRef(0);
  const colorInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => window.clearTimeout(flashTimerRef.current), []);

  const saveField = useCallback(
    (changes: WorkspaceChanges) =>
      saveFieldNow(
        { workspaceId: workspace.id, changes },
        {
          onSettled: () => {
            setIsSavedFlash(true);
            window.clearTimeout(flashTimerRef.current);
            flashTimerRef.current = window.setTimeout(() => setIsSavedFlash(false), SAVED_FLASH_MS);
          },
        },
      ),
    [saveFieldNow, workspace.id],
  );

  const previewInCache = (changes: WorkspaceChanges) => queryClient.setQueryData(workspacesQuery.queryKey, (current) => current?.map((candidate) => (candidate.id === workspace.id ? { ...candidate, ...changes } : candidate)));

  useEffect(() => {
    const input = colorInputRef.current;
    if (!input) return;
    const onChange = () => saveField({ color: input.value });
    input.addEventListener("change", onChange);
    return () => input.removeEventListener("change", onChange);
  }, [saveField]);

  const commitName = () => {
    const value = nameDraft.trim();
    if (value && value !== workspace.name) saveField({ name: value });
  };
  const commitGroup = () => {
    const value = groupDraft.trim();
    if (value && value !== (workspace.group ?? "")) saveField({ group: value });
  };

  const removeWorkspace = async () => {
    if (!window.confirm(`¿Quitar "${workspace.name}" de Lens? La carpeta y sus sesiones no se borran.`)) return;
    await sendJson(`/workspaces/${workspace.id}`, "DELETE").catch(() => {});
    queryClient.setQueryData(workspacesQuery.queryKey, (current) => current?.filter((candidate) => candidate.id !== workspace.id));
    onClose();
    if (currentWorkspaceId === workspace.id) void navigate({ to: "/" });
  };

  const groups = [...new Set((workspaces.data ?? []).map((candidate) => candidate.group).filter(Boolean))];
  const letter = letterOf({ ...workspace, name: nameDraft.trim() || workspace.name });
  const badge = workspace.icon === "crown" ? <CrownIcon /> : workspace.icon !== "letter" && favicon ? <img src={favicon} alt="" /> : letter;
  const modelOptions = {
    model: config.data?.models ?? [],
    effort: (config.data?.efforts ?? []).map((effort) => ({ id: effort, label: EFFORT_LABELS[effort] ?? effort })),
    access: config.data?.access ?? [],
  };

  return (
    <>
      <div className="wss-hero" style={{ "--ws": workspace.color }}>
        <Mochi className="wss-mochi-preview" sizePx={MOCHI_PREVIEW_PX} resolutionPx={MOCHI_PREVIEW_RESOLUTION_PX} state="idle" color={mochiColorFor(workspace)} emote={workspace.mochiEmote ?? ""} outfit={mochiOutfitFor(workspace)} />
        <div className="wss-hero-text">
          <div className="wss-hero-title">
            <span className="wss-badge" id="wss-badge" style={{ "--ws": workspace.color }}>
              {badge}
            </span>
            <label className="visually-hidden" htmlFor="wss-name">
              Nombre
            </label>
            <input id="wss-name" className="wss-name" value={nameDraft} autoComplete="off" onChange={(event) => setNameDraft(event.target.value)} onBlur={commitName} onKeyDown={blurOnEnter} />
          </div>
          <code>{workspace.displayPath ?? workspace.path}</code>
          <div className="wss-mochi-moods" role="radiogroup" aria-label="Personalidad">
            {MOCHI_MOODS.map((mood) => (
              <button key={mood.value} type="button" role="radio" data-wss-mochi-emote={mood.value} aria-checked={(workspace.mochiEmote ?? "") === mood.value} onClick={() => saveField({ mochiEmote: mood.value })}>
                {mood.label}
              </button>
            ))}
          </div>
          <div className="wss-hero-row">
            <div className="wss-mochi-colors" role="radiogroup" aria-label="Color de Mochi">
              {MOCHI_COLORS.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  role="radio"
                  className="wss-mochi-color"
                  data-wss-mochi-color={choice.value}
                  aria-checked={(workspace.mochiColor ?? "classic") === choice.value}
                  title={choice.label}
                  style={{ background: choice.swatch === "workspace" ? mixWithWhite(workspace.color, WORKSPACE_MOCHI_TINT) : choice.swatch }}
                  onClick={() => saveField({ mochiColor: choice.value })}
                ></button>
              ))}
            </div>
            <button
              type="button"
              className="wss-agent-open"
              data-open-agent-editor={workspace.id}
              onClick={() => {
                onClose();
                useDialogsStore.getState().openAgentEditor(workspace.id);
              }}
            >
              Editar agente
            </button>
          </div>
          <MochiOutfitPicker outfits={mochiOutfitsOf(workspace)} color={mochiColorFor(workspace)} onChange={(mochiOutfit) => saveField({ mochiOutfit })} />
        </div>
        <button type="button" className="wss-close" id="wss-close" aria-label="Cerrar" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      {/* Two columns under the header: how it looks and how Claude works on the left, the project's page and its logins
          on the right. */}
      <div className="wss-cards is-columns">
        <div className="wss-col">
          <section className="wss-card">
            <span className="wss-card-title">Apariencia</span>
            <div className="wss-colors">
              {WORKSPACE_PALETTE.map((color) => (
                <button key={color} type="button" className="wss-swatch" data-wss-color={color} style={{ background: color }} aria-pressed={color === workspace.color} aria-label={`Color ${color}`} onClick={() => saveField({ color })}></button>
              ))}
              <label className="wss-custom" title="Otro color">
                <input type="color" id="wss-color" ref={colorInputRef} value={workspace.color} onChange={(event) => previewInCache({ color: event.target.value })} />
                <span>+</span>
              </label>
            </div>
            <div className="wss-segment" role="radiogroup" aria-label="Ícono">
              <button type="button" role="radio" data-wss-icon="favicon" aria-checked={workspace.icon !== "letter" && workspace.icon !== "crown"} disabled={!favicon} onClick={() => saveField({ icon: "favicon" })}>
                {favicon ? <img src={favicon} alt="" /> : null}Favicon
              </button>
              <button type="button" role="radio" data-wss-icon="letter" aria-checked={workspace.icon === "letter" || (!favicon && workspace.icon !== "crown")} onClick={() => saveField({ icon: "letter" })}>
                <span className="wss-letter" style={{ "--ws": workspace.color }}>
                  {letter}
                </span>
                Letra
              </button>
              <button type="button" role="radio" data-wss-icon="crown" aria-checked={workspace.icon === "crown"} onClick={() => saveField({ icon: "crown" })}>
                <span className="wss-crown">
                  <CrownIcon />
                </span>
                Corona
              </button>
            </div>
            <div className="wss-section">
              <label className="wss-label" htmlFor="wss-group">
                Grupo
              </label>
              <input id="wss-group" className="wss-input" value={groupDraft} list="wss-groups" autoComplete="off" onChange={(event) => setGroupDraft(event.target.value)} onBlur={commitGroup} onKeyDown={blurOnEnter} />
              <datalist id="wss-groups">
                {groups.map((group) => (
                  <option key={group} value={group}></option>
                ))}
              </datalist>
            </div>
          </section>
          <section className="wss-card">
            <span className="wss-card-title">Claude</span>
            <div className="wss-grid">
              {MODEL_FIELDS.map(({ field, label, className }) => (
                <label key={field} className={className}>
                  <span className="wss-label">{label}</span>
                  <DialogPicker field={field} title={label} options={modelOptions[field]} value={workspace[field] ?? ""} describe={(value) => describePickerOption(field, value)} onChange={(value) => saveField({ [field]: value })} />
                </label>
              ))}
            </div>
            <div className="wss-toggle">
              <span>
                <b>Nunca en pausa</b>
                <small>Se queda en «En curso» aunque pase más de una hora sin actividad.</small>
              </span>
              <button type="button" className="switch" role="switch" data-wss-never-pause aria-checked={workspace.neverPause === true} aria-label="Nunca en pausa" onClick={() => saveField({ neverPause: !workspace.neverPause })}>
                <i></i>
              </button>
            </div>
          </section>
          <section className="wss-card">
            <span className="wss-card-title">
              Reglas <span className="label-hint">Claude las cumple en cada sesión de este workspace</span>
            </span>
            <RulesEditor id="wss-rules" initialRules={workspace.rules ?? []} onCommit={(rules) => saveField({ rules })} />
          </section>
        </div>
        <div className="wss-col">
          <LensCard workspace={workspace} autoFocus={focusDevUrl} />
          <TabBackgroundCard workspace={workspace} onSave={(tabBackground) => saveField({ tabBackground })} />
          <CredentialsCard workspace={workspace} />
        </div>
      </div>
      <div className="wss-foot">
        <button type="button" className="wss-remove" id="wss-remove" onClick={() => void removeWorkspace()}>
          Quitar de Lens
        </button>
        <span className="wss-saved" id="wss-saved" data-flash={isSavedFlash}>
          {isSavedFlash ? "Guardado" : "Los cambios se guardan solos"}
        </span>
      </div>
    </>
  );
};

export const WorkspaceSettingsDialog = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const workspaceId = useDialogsStore((store) => store.settingsWorkspaceId);
  const focusDevUrl = useDialogsStore((store) => store.focusDevUrl);
  const close = useDialogsStore((store) => store.closeWorkspaceSettings);
  const workspaces = useQuery(workspacesQuery);
  const workspace = workspaces.data?.find((candidate) => candidate.id === workspaceId);
  useModal(dialogRef, Boolean(workspace), close);
  return createPortal(
    <dialog className="modal ws-settings" id="ws-settings-dialog" aria-label="Configurar workspace" ref={dialogRef} onClick={(event) => event.target === event.currentTarget && close()}>
      {workspace ? <SettingsContent key={workspace.id} workspace={workspace} focusDevUrl={focusDevUrl} onClose={close} /> : null}
    </dialog>,
    document.body,
  );
};
