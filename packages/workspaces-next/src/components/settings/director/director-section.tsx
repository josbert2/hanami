import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { notify } from "@/components/notify/notify";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import { settingsWorkspacesQuery } from "../general/general-queries";
import { type DirectorConfig, type DirectorFileKey, type DirectorState, directorQuery, saveDirectorConfig, saveDirectorFile } from "./director-queries";
import "@/styles/director-section.css";

const PESTANAS: { key: DirectorFileKey | "historial"; label: string }[] = [
  { key: "contexto", label: "Contexto" },
  { key: "progreso", label: "Progreso" },
  { key: "aprendido", label: "Aprendido" },
  { key: "historial", label: "Historial" },
];

const fecha = (ms: number) => new Date(ms).toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

const ORIGEN: Record<string, string> = { proyecto: "del proyecto", tuyo: "tuyo", workspaces: "de Workspaces" };

const Elegibles = ({ title, hint, items, chosen, onChange }: { title: string; hint: string; items: { id: string; name: string; description: string; tag: string }[]; chosen: string[]; onChange: (next: string[]) => void }) => {
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  return (
    <div className="settings-card">
      <div className="settings-row">
        <SettingsRowText label={title} hint={hint} />
        <span className="director-count">{chosen.length}/{items.length}</span>
      </div>
      {items.length === 0 ? <p className="settings-hint director-empty">No encontré ninguno en este proyecto ni en tu ~/.claude.</p> : null}
      <div className="director-list">
        {items.map((item) => (
          <label key={item.id} className="director-item">
            <input type="checkbox" checked={chosen.includes(item.id)} onChange={() => toggle(item.id)} />
            <span className="director-item-text">
              <b>{item.name}</b>
              <span className="director-tag">{item.tag}</span>
              {item.description ? <span className="settings-hint">{item.description}</span> : null}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
};

const Configuracion = ({ workspaceId, config, onSaved }: { workspaceId: string; config: DirectorConfig; onSaved: (s: DirectorState) => void }) => {
  const [verify, setVerify] = useState(config.verifyCommand);
  const [rules, setRules] = useState(config.rules);
  useEffect(() => {
    setVerify(config.verifyCommand);
    setRules(config.rules);
  }, [config.verifyCommand, config.rules]);

  const save = (patch: Partial<DirectorConfig>) =>
    saveDirectorConfig(workspaceId, patch).then(onSaved, () => notify({ kind: "error", title: "No pude guardar la configuración" }));
  const dirty = verify !== config.verifyCommand || rules !== config.rules;

  return (
    <div className="settings-card">
      <div className="settings-row">
        <SettingsRowText label="Usar las docs del repo" hint="Si el proyecto trae CLAUDE.md, docs/INDEX.md o gotchas, el director las lee y las respeta." />
        <SwitchButton id="director-repo-docs" label="Usar las docs del repo" isOn={config.useRepoDocs} onToggle={() => void save({ useRepoDocs: !config.useRepoDocs })} />
      </div>
      <div className="settings-row">
        <SettingsRowText label="Actualizar el progreso al terminar" hint="Al final de cada pedido anota qué hizo, qué quedó pendiente y lo que aprendió." />
        <SwitchButton id="director-update-docs" label="Actualizar el progreso al terminar" isOn={config.updateDocs} onToggle={() => void save({ updateDocs: !config.updateDocs })} />
      </div>
      <label className="director-field">
        <span className="settings-label">Comando de verificación</span>
        <span className="settings-hint">Lo corre antes de dar algo por hecho. Vacío: usa las pruebas que encuentre.</span>
        <input className="settings-input" value={verify} placeholder="ej: ops/verificar-local.sh" onChange={(event) => setVerify(event.target.value)} />
      </label>
      <label className="director-field">
        <span className="settings-label">Reglas de este proyecto</span>
        <span className="settings-hint">Se suman a cada pedido en modo Director.</span>
        <textarea className="settings-input director-textarea" rows={4} value={rules} placeholder="ej: commits directo a master; textos en español con «tú»" onChange={(event) => setRules(event.target.value)} />
      </label>
      {dirty ? (
        <div className="director-actions">
          <button type="button" className="settings-button" onClick={() => { setVerify(config.verifyCommand); setRules(config.rules); }}>Descartar</button>
          <button type="button" className="settings-button is-primary" onClick={() => void save({ verifyCommand: verify, rules })}>Guardar</button>
        </div>
      ) : null}
    </div>
  );
};

const Archivo = ({ workspaceId, fileKey, state, onSaved }: { workspaceId: string; fileKey: DirectorFileKey; state: DirectorState; onSaved: (s: DirectorState) => void }) => {
  const file = state.files[fileKey];
  const [text, setText] = useState(file.text);
  useEffect(() => setText(file.text), [file.text, fileKey]);
  const dirty = text !== file.text;
  const save = () => saveDirectorFile(workspaceId, fileKey, text).then((next) => { onSaved(next); notify({ kind: "info", title: `${file.title} guardado` }); }, () => notify({ kind: "error", title: "No pude guardar el archivo" }));

  return (
    <div className="settings-card director-file">
      <span className="settings-hint director-path">{file.path}</span>
      <textarea
        className="settings-input director-editor"
        value={text}
        spellCheck={false}
        placeholder={fileKey === "contexto" ? "Vacío: el primer pedido en modo Director lo arma recorriendo el repo." : "Todavía vacío. Se llena con los pedidos en modo Director."}
        onChange={(event) => setText(event.target.value)}
      />
      {dirty ? (
        <div className="director-actions">
          <button type="button" className="settings-button" onClick={() => setText(file.text)}>Descartar</button>
          <button type="button" className="settings-button is-primary" onClick={() => void save()}>Guardar</button>
        </div>
      ) : null}
    </div>
  );
};

const Historial = ({ state }: { state: DirectorState }) =>
  state.history.length === 0 ? (
    <p className="settings-hint">Todavía no hay pedidos en modo Director en este proyecto.</p>
  ) : (
    <div className="settings-card">
      {state.history.map((entry) => (
        <div key={entry.runId} className="settings-row director-run">
          <SettingsRowText
            label={entry.title || "(sin título)"}
            hint={`${fecha(entry.endedAt)} · ${entry.state === "finished" ? "terminó" : "se detuvo"} · ${entry.files.length} ${entry.files.length === 1 ? "archivo" : "archivos"}${entry.files.length ? `: ${entry.files.slice(0, 3).map((f) => f.path.split("/").pop()).join(", ")}${entry.files.length > 3 ? "…" : ""}` : ""}`}
          />
        </div>
      ))}
    </div>
  );

export const DirectorSection = () => {
  const queryClient = useQueryClient();
  const workspaces = useQuery(settingsWorkspacesQuery);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [tab, setTab] = useState<DirectorFileKey | "historial">("contexto");
  const list = workspaces.data ?? [];
  const selected = workspaceId ?? list[0]?.id ?? null;
  const director = useQuery({ ...directorQuery(selected ?? "-"), enabled: selected !== null });
  const onSaved = (next: DirectorState) => queryClient.setQueryData(directorQuery(next.workspaceId).queryKey, next);

  if (!list.length) return <p className="settings-hint">Crea un workspace para configurar su director.</p>;

  return (
    <>
      <p className="settings-hint director-intro">
        Elige «Director» en el selector de modo del composer y cada pedido sigue el ciclo completo: ubica, reproduce, arregla, verifica y documenta. Cada
        proyecto guarda su propio contexto por su id.
      </p>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Proyecto" hint={selected ? `ID ${selected}` : ""} />
          <select className="settings-input director-select" value={selected ?? ""} onChange={(event) => setWorkspaceId(event.target.value)}>
            {list.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>
        </div>
        {director.data ? (
          <div className="settings-row">
            <SettingsRowText
              label="Docs del repo"
              hint={director.data.repoDocs.length ? director.data.repoDocs.join(" · ") : "Este repo no trae CLAUDE.md ni docs propias: el director usa sólo su contexto."}
            />
          </div>
        ) : null}
      </div>

      {director.isError ? <p className="phone-warn">No pude leer el director de este proyecto.</p> : null}
      {selected && director.data ? (
        <>
          <Configuracion workspaceId={selected} config={director.data.config} onSaved={onSaved} />
          <Elegibles
            title="Skills y comandos"
            hint="Los que marques, el director los usa cuando el pedido calce (por ejemplo /director en Wasin)."
            items={director.data.available.skills.map((x) => ({ id: x.name, name: x.kind === "comando" ? `/${x.name}` : x.name, description: x.description, tag: `${x.kind} ${ORIGEN[x.origin] ?? x.origin}` }))}
            chosen={director.data.config.skills}
            onChange={(skills) => void saveDirectorConfig(selected, { skills }).then(onSaved, () => notify({ kind: "error", title: "No pude guardar los skills" }))}
          />
          <Elegibles
            title="Subagentes"
            hint="El director delega en los que marques y verifica lo que entregan."
            items={director.data.available.agents.map((x) => ({ id: x.id, name: x.name, description: x.description, tag: ORIGEN[x.origin] ?? x.origin }))}
            chosen={director.data.config.agents}
            onChange={(agents) => void saveDirectorConfig(selected, { agents }).then(onSaved, () => notify({ kind: "error", title: "No pude guardar los subagentes" }))}
          />
          <div className="director-tabs" role="tablist" aria-label="Contenido del director">
            {PESTANAS.map((p) => (
              <button key={p.key} type="button" role="tab" aria-selected={tab === p.key} className="director-tab" onClick={() => setTab(p.key)}>
                {p.label}
                {p.key === "historial" ? <span className="director-count">{director.data.history.length}</span> : null}
              </button>
            ))}
          </div>
          {tab === "historial" ? <Historial state={director.data} /> : <Archivo workspaceId={selected} fileKey={tab} state={director.data} onSaved={onSaved} />}
        </>
      ) : null}
    </>
  );
};
