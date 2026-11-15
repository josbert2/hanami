import { CloseX } from "@/components/icons/close-x";
import { useQuery } from "@tanstack/react-query";
import { type FocusEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { speakText } from "@/components/notify/speak-text";
import type { AgentProfile } from "@/components/sidebar/sidebar-api";
import { useSaveWorkspaceField } from "@/components/sidebar/use-save-workspace-field";
import { PlainMochi } from "@/components/thread/plain-mochi";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import {
  AGENT_ARC_MOCHI_PX,
  AGENT_ARC_SLOTS,
  AGENT_CUSTOM_COLOR_FALLBACK,
  AGENT_DESCRIPTION_MAX_CHARS,
  AGENT_EMOTIONS,
  AGENT_GEMS,
  AGENT_LABEL_MAX_CHARS,
  AGENT_LANGUAGES,
  AGENT_LIVE_RESOLUTION_PX,
  AGENT_NAME_MAX_CHARS,
  AGENT_RING_FILL_FALLBACK,
  AGENT_RING_MOCHI_PX,
  AGENT_STATES,
  AGENT_VOICE_NAME_CHARS,
  AGENT_VOICE_RATES,
  AGENT_VOICES_SHOWN,
  FULL_TURN_DEG,
} from "./dialogs-constants";
import { useDialogsStore } from "./dialogs-store";
import { agentProfileOf } from "./utils/agent-profile-of";
import { useModal } from "./use-modal";

type ProfileTextField = "name" | "label" | "description";

const RESOLUTION_SCALE = 2;

const readVoices = () => (window.speechSynthesis?.getVoices() ?? []).filter((voice) => /^(es|en|pt)/i.test(voice.lang)).slice(0, AGENT_VOICES_SHOWN);

const gemBackground = ({ light, deep }: { light: number[]; deep: number[] }) => `radial-gradient(circle closest-side, rgb(${light.join(",")}) 0%, rgb(${deep.join(",")}) 100%)`;

const useVoices = () => {
  const [voices, setVoices] = useState(readVoices);
  useEffect(() => {
    const onVoicesChanged = () => setVoices(readVoices());
    window.speechSynthesis?.addEventListener?.("voiceschanged", onVoicesChanged);
    return () => window.speechSynthesis?.removeEventListener?.("voiceschanged", onVoicesChanged);
  }, []);
  return voices;
};

// Editor de agente: the workspace's Mochi as an agent — an emotion ring around the live avatar (it turns to put the
// chosen one on top), its states in an arc carousel, gem colours, and the profile that goes to Claude: name, role,
// description, language, notices and a voice that reads the reply when it's done.
const AgentEditor = ({ workspace, onClose }: { workspace: Workspace; onClose: () => void }) => {
  const { mutate: saveField } = useSaveWorkspaceField();
  const voices = useVoices();
  const [previewState, setPreviewState] = useState("idle");
  const profile = agentProfileOf(workspace);
  const emote = workspace.mochiEmote ?? "";
  const color = mochiColorFor(workspace);
  const displayName = profile.name || workspace.name;
  const emoteIndex = Math.max(0, AGENT_EMOTIONS.findIndex((emotion) => emotion.value === emote));
  const stepDeg = FULL_TURN_DEG / AGENT_EMOTIONS.length;
  const stateIndex = Math.max(0, AGENT_STATES.findIndex((agentState) => agentState.value === previewState));
  const ringFill = color || AGENT_RING_FILL_FALLBACK;
  const customColorRef = useRef<HTMLInputElement>(null);

  // The native "change" (when the picker closes), not React's per-drag onChange: one save per colour picked.
  useEffect(() => {
    const input = customColorRef.current;
    if (!input) return;
    const onChange = () => saveField({ workspaceId: workspace.id, changes: { mochiColor: input.value } });
    input.addEventListener("change", onChange);
    return () => input.removeEventListener("change", onChange);
  }, [saveField, workspace.id]);

  const saveWorkspace = (changes: { mochiEmote?: string; mochiColor?: string }) => saveField({ workspaceId: workspace.id, changes });
  const saveProfile = (changes: Partial<AgentProfile>) => saveField({ workspaceId: workspace.id, changes: { agentProfile: { ...profile, ...changes } } });
  const saveText = (field: ProfileTextField) => (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = event.currentTarget.value.trim();
    if (value !== profile[field]) saveProfile({ [field]: value });
  };
  const previewVoice = () => speakText(`Hola, soy ${displayName}. Así te voy a leer las respuestas cuando termine.`, { ...profile, voice: profile.voice === "off" ? "system" : profile.voice });

  return (
    <>
      <header className="agent-head">
        <h2>{displayName}</h2>
        <button type="button" className="agent-close" data-agent-close="" aria-label="Cerrar" onClick={onClose}>
          <CloseX />
        </button>
      </header>
      <div className="agent-scroll">
        <div className="agent-stage">
          <div className="agent-ring" role="radiogroup" aria-label="Emoción" style={{ "--turn": `${-emoteIndex * stepDeg}deg` }}>
            {AGENT_EMOTIONS.map((emotion, index) => (
              <div className="agent-ring-slot" key={emotion.value} style={{ "--a": `${index * stepDeg}deg` }}>
                <div className="agent-ring-upright">
                  <button
                    type="button"
                    role="radio"
                    className="agent-emotion"
                    data-agent-emote={emotion.value}
                    aria-checked={emotion.value === emote}
                    aria-label={emotion.label}
                    title={emotion.label}
                    style={{ background: ringFill }}
                    onClick={() => saveWorkspace({ mochiEmote: emotion.value })}
                  >
                    <PlainMochi state="idle" color={color} emote={emotion.value} hasColorAttributes ariaLabel={null} resolutionPx={AGENT_RING_MOCHI_PX * RESOLUTION_SCALE} sizePx={AGENT_RING_MOCHI_PX} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <PlainMochi className="agent-live" state={previewState} color={color} emote={emote} outfit={mochiOutfitFor(workspace)} hasColorAttributes ariaLabel={`Vista en vivo de ${displayName}`} resolutionPx={AGENT_LIVE_RESOLUTION_PX} />
          <div className="agent-arc" role="listbox" aria-label="Estado">
            {AGENT_STATES.map((agentState, index) => {
              const offset = index - stateIndex;
              const slot = AGENT_ARC_SLOTS[Math.min(Math.abs(offset), AGENT_ARC_SLOTS.length - 1)] ?? { x: 0, y: 0 };
              const isHidden = Math.abs(offset) >= AGENT_ARC_SLOTS.length;
              return (
                <button
                  key={agentState.value}
                  type="button"
                  role="option"
                  className="agent-arc-item"
                  data-agent-state={agentState.value}
                  aria-selected={offset === 0}
                  aria-label={agentState.label}
                  title={agentState.label}
                  style={{ transform: `translate(${Math.sign(offset) * slot.x}px, ${slot.y}px)`, ...(isHidden ? { opacity: 0, pointerEvents: "none" } : {}) }}
                  onClick={() => setPreviewState(agentState.value)}
                >
                  <PlainMochi state={agentState.value} color={color} emote={emote} hasColorAttributes ariaLabel={null} resolutionPx={AGENT_ARC_MOCHI_PX * RESOLUTION_SCALE} sizePx={AGENT_ARC_MOCHI_PX} />
                </button>
              );
            })}
          </div>
          <div className="agent-state-name">{AGENT_STATES[stateIndex]?.label}</div>
        </div>
        <div className="agent-gems" role="radiogroup" aria-label="Color del agente">
          {AGENT_GEMS.map((gem) => (
            <button
              key={gem.value}
              type="button"
              role="radio"
              className="agent-gem"
              data-agent-color={gem.value}
              aria-checked={(workspace.mochiColor ?? "classic") === gem.value}
              aria-label={gem.label}
              title={gem.label}
              style={{ background: gemBackground(gem) }}
              onClick={() => saveWorkspace({ mochiColor: gem.value })}
            >
              <i></i>
            </button>
          ))}
          <label className="agent-gem is-custom" title="Otro color">
            <input
              type="color"
              data-agent-custom=""
              defaultValue={/^#/.test(workspace.mochiColor ?? "") ? workspace.mochiColor : AGENT_CUSTOM_COLOR_FALLBACK}
              aria-label="Otro color"
              ref={customColorRef}
            />
          </label>
        </div>
        <div className="agent-card">
          <label className="agent-field">
            <span>Nombre</span>
            <input data-agent-field="name" maxLength={AGENT_NAME_MAX_CHARS} placeholder={workspace.name} defaultValue={profile.name} onBlur={saveText("name")} />
          </label>
          <label className="agent-field">
            <span>Etiqueta</span>
            <input data-agent-field="label" maxLength={AGENT_LABEL_MAX_CHARS} placeholder="Frontend, seguridad, copy…" defaultValue={profile.label} onBlur={saveText("label")} />
          </label>
          <label className="agent-field is-tall">
            <span>Descripción</span>
            <textarea
              data-agent-field="description"
              maxLength={AGENT_DESCRIPTION_MAX_CHARS}
              rows={2}
              placeholder="Cómo quieres que trabaje: un segundo par de ojos para permisos y privacidad…"
              defaultValue={profile.description}
              onBlur={saveText("description")}
            ></textarea>
          </label>
        </div>
        <div className="agent-card">
          <div className="agent-row">
            <span className="agent-row-label">
              <svg viewBox="0 0 24 24" width="17" height="17">
                <circle cx="12" cy="12" r="9"></circle>
                <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"></path>
              </svg>
              Idioma
            </span>
            <label className="select">
              <select data-agent-field="language" value={profile.language} onChange={(event) => saveProfile({ language: event.target.value })}>
                {AGENT_LANGUAGES.map((language) => (
                  <option key={language.value} value={language.value}>
                    {language.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="agent-row">
            <span className="agent-row-label">
              <svg viewBox="0 0 24 24" width="17" height="17">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"></path>
              </svg>
              <span>
                Avisos<small>Cuando termina, pregunta o pide permiso.</small>
              </span>
            </span>
            <button type="button" className="switch" data-agent-toggle="notify" role="switch" aria-checked={profile.notify} aria-label="Avisos" onClick={() => saveProfile({ notify: !profile.notify })}>
              <i></i>
            </button>
          </div>
        </div>
        <div className="agent-card">
          <div className="agent-row">
            <span className="agent-row-label">
              <svg viewBox="0 0 24 24" width="17" height="17">
                <path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"></path>
              </svg>
              <span>
                Voz<small>Lee la respuesta cuando termina.</small>
              </span>
            </span>
            <span className="agent-voice">
              <button type="button" className="agent-play" data-agent-preview-voice="" aria-label="Escuchar la voz" onClick={previewVoice}>
                <svg viewBox="0 0 24 24" width="15" height="15">
                  <path d="M7 5.4 18 12 7 18.6z"></path>
                </svg>
              </button>
              <label className="select">
                <select data-agent-field="voice" value={profile.voice} onChange={(event) => saveProfile({ voice: event.target.value })}>
                  <option value="off">Apagada</option>
                  <option value="system">Voz del sistema</option>
                  {voices.map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name.replace(/^(Microsoft|Google)\s*/, "").slice(0, AGENT_VOICE_NAME_CHARS)}
                    </option>
                  ))}
                </select>
              </label>
            </span>
          </div>
          <div className="agent-speed" role="radiogroup" aria-label="Velocidad de la voz">
            {AGENT_VOICE_RATES.map((rate) => (
              <button key={rate} type="button" role="radio" data-agent-rate={rate} aria-checked={profile.voiceRate === rate} onClick={() => saveProfile({ voiceRate: rate })}>
                {`${String(rate).replace(".", ",")}×`}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export const AgentProfileDialog = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const workspaceId = useDialogsStore((store) => store.agentEditorWorkspaceId);
  const closeAgentEditor = useDialogsStore((store) => store.closeAgentEditor);
  const close = useCallback(() => closeAgentEditor(), [closeAgentEditor]);
  const workspaces = useQuery(workspacesQuery);
  const workspace = workspaces.data?.find((candidate) => candidate.id === workspaceId);
  useModal(dialogRef, Boolean(workspace), close);
  return createPortal(
    <dialog className="modal agent-editor" aria-label="Editor de agente" ref={dialogRef} onClick={(event) => event.target === event.currentTarget && close()}>
      {workspace ? <AgentEditor key={workspace.id} workspace={workspace} onClose={close} /> : null}
    </dialog>,
    document.body,
  );
};
