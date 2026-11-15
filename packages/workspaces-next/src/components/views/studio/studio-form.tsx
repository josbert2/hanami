import { CloseX } from "@/components/icons/close-x";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { apiRequest } from "@/api/client";
import { sessionsQuery } from "@/api/queries";
import { agentLibraryQuery } from "@/components/composer/composer-queries";
import { AgentIcon, SessionIcon, ShapesIcon, SkillIcon } from "./studio-icons";
import { StudioPicker, type StudioPickerOption } from "./studio-picker";
import { PalettePicker } from "./palette-picker";
import { ReferencePicker } from "./reference-picker";
import { iconSetsQuery } from "./studio-queries";
import type { StudioDraft, StudioMode, StudioPlatform } from "./studio-types";

const VARIANTS_MAX = 6;
const DESIGN_SKILL = /design|ui|frontend|motion|baseline|accessib|huashu|mobile|tailwind|css|mockup/i;
const MODES: { id: StudioMode; label: string }[] = [
  { id: "variantes", label: "Variantes" },
  { id: "estados", label: "Estados" },
  { id: "tamanos", label: "Tamaños" },
];
const PLATFORMS: { id: StudioPlatform; label: string }[] = [
  { id: "web", label: "Web" },
  { id: "tablet", label: "Tablet" },
  { id: "movil", label: "Móvil" },
];

export const EMPTY_DRAFT: StudioDraft = {
  request: "",
  mode: "variantes",
  variants: 3,
  platform: "web",
  paletteId: "",
  icons: null,
  skills: [],
  agent: "",
  references: [],
  parentSessionId: "",
};

interface SkillEntry {
  name: string;
  description?: string;
}

const Segmented = <Value extends string>({ options, value, onChange, label }: { options: { id: Value; label: string }[]; value: Value; onChange: (value: Value) => void; label: string }) => (
  <div className="sx-seg" role="radiogroup" aria-label={label}>
    {options.map((option) => (
      <button key={option.id} type="button" role="radio" aria-checked={value === option.id} onClick={() => onChange(option.id)}>
        {option.label}
      </button>
    ))}
  </div>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="sx-field">
    <span className="sx-label">{label}</span>
    {children}
  </div>
);

interface StudioFormProps {
  workspaceId: string;
  draft: StudioDraft;
  onChange: (draft: StudioDraft) => void;
  onSubmit: () => void;
  isSending: boolean;
}

export const StudioForm = ({ workspaceId, draft, onChange, onSubmit, isSending }: StudioFormProps) => {
  const set = <Key extends keyof StudioDraft>(key: Key, value: StudioDraft[Key]) => onChange({ ...draft, [key]: value });
  const sessions = useQuery(sessionsQuery(workspaceId)).data ?? [];
  const agents = useQuery(agentLibraryQuery).data ?? [];
  const iconSets = useQuery(iconSetsQuery).data;
  const skills = useQuery({ queryKey: ["agents", "skills"], queryFn: ({ signal }) => apiRequest<SkillEntry[]>("/agents/skills", { signal }).catch(() => []), staleTime: 5 * 60_000 }).data ?? [];

  // Defaults that need data: the latest session as the parent, and the icon set from ~/.config/agentation/diseno.json.
  useEffect(() => {
    if (!draft.parentSessionId && sessions[0]) onChange({ ...draft, parentSessionId: sessions[0].sessionId });
  }, [sessions[0]?.sessionId]);
  useEffect(() => {
    if (!draft.icons && iconSets?.preferred) onChange({ ...draft, icons: iconSets.preferred });
  }, [iconSets?.preferred?.set]);

  const skillOptions: StudioPickerOption[] = [...skills]
    .sort((first, second) => Number(DESIGN_SKILL.test(second.name)) - Number(DESIGN_SKILL.test(first.name)) || first.name.localeCompare(second.name))
    .map((skill) => ({ id: skill.name, label: skill.name, description: skill.description, group: DESIGN_SKILL.test(skill.name) ? "De diseño" : "Otras" }));
  const agentOptions: StudioPickerOption[] = agents
    .map((agent) => ({ id: agent.name, label: agent.name, description: agent.description, group: agent.workspaceIds?.length ? "De este proyecto" : "Globales" }))
    .sort((first, second) => first.group.localeCompare(second.group));
  const sessionOptions: StudioPickerOption[] = [
    { id: "", label: "Ninguna", description: "Solo el pedido, sin contexto heredado" },
    ...sessions.slice(0, 40).map((session) => ({ id: session.sessionId, label: session.title || session.sessionId.slice(0, 8), description: session.lastModified ? new Date(session.lastModified).toLocaleString("es") : undefined })),
  ];
  const activeSet = iconSets?.sets.find((set) => set.set === draft.icons?.set);
  const iconSetOptions: StudioPickerOption[] = [
    { id: "", label: "Sin set fijo", description: "Claude elige los iconos" },
    ...(iconSets?.sets ?? []).map((set) => ({ id: set.set, label: set.name, description: `${set.icons.toLocaleString("es")} iconos · ${set.styles.length} estilos` })),
  ];
  const iconStyleOptions: StudioPickerOption[] = (activeSet?.styles ?? []).map((style) => ({ id: style, label: style }));

  return (
    <form
      className="sx-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Field label="Qué quieres">
        <textarea
          className="sx-input sx-request"
          rows={4}
          placeholder="Pantalla de checkout con resumen del carro, cupón y pago en un paso…"
          value={draft.request}
          onChange={(event) => set("request", event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) onSubmit();
          }}
        />
      </Field>

      <Field label="Contexto de la sesión">
        <StudioPicker label="Sesión de la que hereda contexto" title="Hereda contexto de" icon={<SessionIcon />} placeholder="Ninguna" searchable options={sessionOptions} value={draft.parentSessionId} onChange={(next) => set("parentSessionId", typeof next === "string" ? next : "")} />
      </Field>

      <Field label="Qué armar">
        <Segmented label="Qué armar" options={MODES} value={draft.mode} onChange={(mode) => set("mode", mode)} />
      </Field>

      {draft.mode === "variantes" && (
        <Field label={`Variantes · ${draft.variants}`}>
          <div className="sx-stepper" role="radiogroup" aria-label="Cuántas variantes">
            {Array.from({ length: VARIANTS_MAX }, (_, index) => index + 1).map((count) => (
              <button key={count} type="button" role="radio" aria-checked={draft.variants === count} onClick={() => set("variants", count)}>
                {count}
              </button>
            ))}
          </div>
        </Field>
      )}

      {draft.mode !== "tamanos" && (
        <Field label="Pantalla">
          <Segmented label="Pantalla" options={PLATFORMS} value={draft.platform} onChange={(platform) => set("platform", platform)} />
        </Field>
      )}

      <Field label="Paleta">
        <PalettePicker workspaceId={workspaceId} value={draft.paletteId} onChange={(paletteId) => set("paletteId", paletteId)} />
      </Field>

      <Field label="Iconos (mobbin-clone-pro)">
        <div className="sx-stack">
          <StudioPicker
            label="Set de iconos"
            title="Set de iconos"
            icon={<ShapesIcon />}
            placeholder="Sin set fijo"
            options={iconSetOptions}
            value={draft.icons?.set ?? ""}
            onChange={(next) => {
              const chosen = iconSets?.sets.find((candidate) => candidate.set === next);
              set("icons", chosen ? { set: chosen.set, style: chosen.defaultStyle } : null);
            }}
          />
          {activeSet && <StudioPicker label="Estilo de los iconos" title={`Estilos de ${activeSet.name}`} placeholder="Estilo" options={iconStyleOptions} value={draft.icons?.style ?? ""} onChange={(next) => typeof next === "string" && next && set("icons", { set: activeSet.set, style: next })} />}
        </div>
      </Field>

      <Field label="Skills">
        <StudioPicker label="Skills de diseño" title="Skills" icon={<SkillIcon />} placeholder="Ninguna" isMultiple searchable options={skillOptions} value={draft.skills} onChange={(next) => set("skills", Array.isArray(next) ? next : [])} />
        {draft.skills.length > 0 && (
          <div className="sx-tokens">
            {draft.skills.map((skill) => (
              <span key={skill} className="sx-token">
                {skill}
                <button type="button" aria-label={`Quitar ${skill}`} onClick={() => set("skills", draft.skills.filter((name) => name !== skill))}>
                  <CloseX />
                </button>
              </span>
            ))}
          </div>
        )}
      </Field>

      <Field label="Agente">
        <StudioPicker label="Agente" title="Agente" icon={<AgentIcon />} placeholder="Ninguno" options={agentOptions} value={draft.agent} onChange={(next) => set("agent", typeof next === "string" ? next : "")} emptyText="No hay agentes" />
      </Field>

      <Field label={`Referencias${draft.references.length ? ` · ${draft.references.length}` : ""}`}>
        <ReferencePicker value={draft.references} onChange={(references) => set("references", references)} />
      </Field>

      <div className="sx-form-foot">
        <button type="submit" className="sx-button is-primary is-wide" disabled={isSending || !draft.request.trim()}>
          {isSending ? "Preparando…" : "Generar"}
        </button>
        <span className="sx-hint">Ctrl + Enter</span>
      </div>
    </form>
  );
};
