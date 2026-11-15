import { CloseX } from "@/components/icons/close-x";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useLiveEvent } from "@/live/use-live-event";
import { notify } from "@/components/notify/notify";
import { settingsWorkspacesQuery } from "../general/general-queries";
import {
  analyzeDirectorEcc,
  type DirectorConfig,
  type DirectorFileKey,
  type DirectorHistoryEntry,
  type DirectorState,
  type DirectorStepName,
  directorQuery,
  saveDirectorConfig,
  saveDirectorFile,
  syncDirectorVault,
} from "./director-queries";
import "@/styles/director-section.css";

// Ajustes → Director · el ciclo como columna (mockup manual-20261023-1100-ajustes-director, variante 3): every setting
// sits in the step of the cycle where it acts — ubica, reproduce, arregla, verifica, documenta — and the project's
// rules, which apply to all of them, go on top.

const HISTORY_SHOWN = 6;
const TOOL_KINDS = [
  { id: "all", label: "Todo" },
  { id: "skill", label: "Skills" },
  { id: "comando", label: "Comandos" },
  { id: "agent", label: "Subagentes" },
] as const;
const TOOL_ORIGINS = [
  { id: "all", label: "Todos" },
  { id: "proyecto", label: "Proyecto" },
  { id: "tuyo", label: "Tuyos" },
  { id: "workspaces", label: "Workspaces" },
  { id: "ecc", label: "ECC" },
] as const;
const ORIGIN_NAMES: Record<string, string> = { proyecto: "del proyecto", tuyo: "tuyo", workspaces: "de Workspaces", ecc: "ECC" };
const SHEET_LIMIT = 80;

interface Tool {
  key: string;
  id: string;
  name: string;
  description: string;
  kind: "skill" | "comando" | "agent";
  origin: string;
}

const fecha = (milliseconds: number) => new Date(milliseconds).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const hora = (milliseconds: number) => new Date(milliseconds).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
const stateWords = (state: string) => (state === "finished" ? "terminó" : state === "error" ? "falló" : "se detuvo");
const stateDot = (state: string) => (state === "finished" ? "ok" : state === "error" ? "err" : "stop");
const HISTORY_STEPS: { step: DirectorStepName; label: string }[] = [
  { step: "ubica", label: "Ubica" },
  { step: "reproduce", label: "Reproduce" },
  { step: "arregla", label: "Arregla" },
  { step: "verifica", label: "Verifica" },
  { step: "documenta", label: "Documenta" },
];
const stepDot = (run: DirectorHistoryEntry, step: DirectorStepName) => {
  if (!run.steps) return "none";
  if (run.steps.stoppedAt === step) return stateDot(run.state);
  return run.steps.counts[step] ? "ok" : "skip";
};
const stepTitle = (run: DirectorHistoryEntry, step: DirectorStepName, label: string) => {
  if (!run.steps) return `${label}: esta corrida es anterior al registro por paso`;
  if (run.steps.stoppedAt === step) return `${label}: ${stateWords(run.state)} aquí`;
  const count = run.steps.counts[step];
  return count ? `${label}: ${count} ${count === 1 ? "acción" : "acciones"}` : `${label}: no pasó por aquí`;
};
const sizeOf = (text: string) => (text.length < 1024 ? `${text.length} B` : `${(text.length / 1024).toFixed(1).replace(".", ",")} KB`);

const Switch = ({ isOn, label, onToggle, isBusy = false }: { isOn: boolean; label: string; onToggle: () => void; isBusy?: boolean }) => (
  <button type="button" className={`dsx-sw${isOn ? " is-on" : ""}${isBusy ? " is-busy" : ""}`} role="switch" aria-checked={isOn} aria-label={label} onClick={onToggle}>
    <i />
  </button>
);

const Row = ({ title, hint, tag, children }: { title: ReactNode; hint: ReactNode; tag?: string; children?: ReactNode }) => (
  <div className="dsx-row">
    <div className="dsx-row-t">
      <b>
        {title}
        {tag ? <span className="dsx-tag">{tag}</span> : null}
      </b>
      <span>{hint}</span>
    </div>
    {children}
  </div>
);

const Step = ({ number, title, hint, isLive = false, children }: { number: number; title: string; hint: string; isLive?: boolean; children: ReactNode }) => (
  <div className={`dsx-step${isLive ? " is-live" : ""}`}>
    <span className="dsx-n">{number}</span>
    <div className="dsx-card">
      <div className="dsx-sh">
        <h4>{title}</h4>
        <span>{hint}</span>
      </div>
      {children}
    </div>
  </div>
);

// A Director file (CONTEXTO, PROGRESO, APRENDIDO): a line with its size; «Editar» opens it right there.
const FileLine = ({ workspaceId, fileKey, state, meta, onSaved }: { workspaceId: string; fileKey: DirectorFileKey; state: DirectorState; meta: string; onSaved: (next: DirectorState) => void }) => {
  const file = state.files[fileKey];
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState(file.text);
  useEffect(() => setText(file.text), [file.text]);
  const isDirty = text !== file.text;
  const save = () =>
    saveDirectorFile(workspaceId, fileKey, text).then(
      (next) => {
        onSaved(next);
        notify({ kind: "info", title: `${file.title} guardado` });
      },
      () => notify({ kind: "error", title: "No pude guardar el archivo" }),
    );
  return (
    <>
      <div className="dsx-fl">
        <b>{file.path.split("/").pop()}</b>
        <span>{file.text.trim() ? meta : "Todavía vacío"}</span>
        <button type="button" className="dsx-btn is-sm" aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
          {isOpen ? "Cerrar" : "Editar"}
        </button>
      </div>
      {isOpen ? (
        <div className="dsx-editor">
          <span className="dsx-path">{file.path}</span>
          <textarea
            className="dsx-area"
            value={text}
            spellCheck={false}
            placeholder={fileKey === "contexto" ? "Vacío: el primer pedido en modo Director lo arma recorriendo el repo." : "Se llena con los pedidos en modo Director."}
            onChange={(event) => setText(event.target.value)}
          />
          {isDirty ? (
            <div className="dsx-actions">
              <button type="button" className="dsx-btn is-sm" onClick={() => setText(file.text)}>
                Descartar
              </button>
              <button type="button" className="dsx-btn is-sm is-pri" onClick={() => void save()}>
                Guardar
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
};

// «Agregar…»: a side sheet with every skill, command and subagent the Director can use, filtered by kind and origin.
const ToolSheet = ({ tools, chosen, onClose, onAdd }: { tools: Tool[]; chosen: Set<string>; onClose: () => void; onAdd: (keys: Set<string>) => void }) => {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<(typeof TOOL_KINDS)[number]["id"]>("all");
  const [origin, setOrigin] = useState<(typeof TOOL_ORIGINS)[number]["id"]>("all");
  const [picked, setPicked] = useState(() => new Set(chosen));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matching = tools.filter(
    (tool) => (kind === "all" || tool.kind === kind) && (origin === "all" || tool.origin === origin) && words.every((word) => `${tool.name} ${tool.description}`.toLowerCase().includes(word)),
  );
  const shown = matching.slice(0, SHEET_LIMIT);
  const added = [...picked].filter((key) => !chosen.has(key)).length;
  const toggle = (key: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return (
    <div className="dsx-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="dsx-sheet" role="dialog" aria-modal="true" aria-label="Agregar herramientas">
        <header>
          <h4>Agregar a «Arregla»</h4>
          <button type="button" className="dsx-btn is-sm is-ghost" aria-label="Cerrar" onClick={onClose}>
            Cerrar
          </button>
        </header>
        <div className="dsx-sheet-body">
          <label className="dsx-input">
            <input autoFocus value={query} placeholder="Buscar skills, comandos o subagentes" onChange={(event) => setQuery(event.target.value)} />
            <kbd>Esc</kbd>
          </label>
          <span className="dsx-seg" role="radiogroup" aria-label="Tipo">
            {TOOL_KINDS.map((option) => (
              <button key={option.id} type="button" role="radio" aria-checked={kind === option.id} onClick={() => setKind(option.id)}>
                {option.label}
              </button>
            ))}
          </span>
          <span className="dsx-seg" role="radiogroup" aria-label="Origen">
            {TOOL_ORIGINS.map((option) => (
              <button key={option.id} type="button" role="radio" aria-checked={origin === option.id} onClick={() => setOrigin(option.id)}>
                {option.label}
              </button>
            ))}
          </span>
          <div className="dsx-grp">
            {matching.length} de {tools.length} {query.trim() ? "coinciden" : ""}
          </div>
          <div className="dsx-items">
            {shown.map((tool) => (
              <button key={tool.key} type="button" className={`dsx-item${picked.has(tool.key) ? " is-on" : ""}`} aria-pressed={picked.has(tool.key)} onClick={() => toggle(tool.key)}>
                <span className="dsx-chk" />
                <span>
                  <span className="dsx-nm">{tool.kind === "comando" ? `/${tool.name}` : tool.name}</span>
                  {tool.description ? <span className="dsx-ds">{tool.description}</span> : null}
                </span>
                <span className="dsx-tag">{ORIGIN_NAMES[tool.origin] ?? tool.origin}</span>
              </button>
            ))}
            {matching.length > shown.length ? <p className="dsx-hint">Y {matching.length - shown.length} más: afina la búsqueda.</p> : null}
            {!matching.length ? <p className="dsx-hint">Nada coincide. Prueba con otro filtro.</p> : null}
          </div>
        </div>
        <footer>
          <span className="dsx-count">
            {added ? `${added} ${added === 1 ? "nuevo" : "nuevos"} · ` : ""}
            {picked.size} en total
          </span>
          <button type="button" className="dsx-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="dsx-btn is-pri" onClick={() => onAdd(picked)}>
            Agregar
          </button>
        </footer>
      </aside>
    </div>
  );
};

const RulesCard = ({ workspaceId, config, onSaved }: { workspaceId: string; config: DirectorConfig; onSaved: (next: DirectorState) => void }) => {
  const [rules, setRules] = useState(config.rules);
  useEffect(() => setRules(config.rules), [config.rules]);
  const isDirty = rules !== config.rules;
  return (
    <div className="dsx-card dsx-always">
      <h5>En todos los pasos</h5>
      <div className="dsx-always-body">
        <textarea className="dsx-area" rows={Math.max(3, Math.min(8, rules.split("\n").length + 1))} value={rules} placeholder="ej: commits directo a master; textos en español con «tú»" onChange={(event) => setRules(event.target.value)} />
        {isDirty ? (
          <div className="dsx-actions">
            <button type="button" className="dsx-btn is-sm" onClick={() => setRules(config.rules)}>
              Descartar
            </button>
            <button
              type="button"
              className="dsx-btn is-sm is-pri"
              onClick={() => void saveDirectorConfig(workspaceId, { rules }).then(onSaved, () => notify({ kind: "error", title: "No pude guardar las reglas" }))}
            >
              Guardar
            </button>
          </div>
        ) : null}
      </div>
      <span className="dsx-tag">Reglas del proyecto</span>
    </div>
  );
};

const VerifyField = ({ workspaceId, config, onSaved }: { workspaceId: string; config: DirectorConfig; onSaved: (next: DirectorState) => void }) => {
  const [verify, setVerify] = useState(config.verifyCommand);
  useEffect(() => setVerify(config.verifyCommand), [config.verifyCommand]);
  const save = () => verify !== config.verifyCommand && void saveDirectorConfig(workspaceId, { verifyCommand: verify }).then(onSaved, () => notify({ kind: "error", title: "No pude guardar el comando" }));
  return (
    <div className="dsx-field">
      <b>Comando de verificación</b>
      <span>Vacío: usa las pruebas que encuentre.</span>
      <input className="dsx-input is-mono" value={verify} spellCheck={false} placeholder="ej: ops/verificar-local.sh" onChange={(event) => setVerify(event.target.value)} onBlur={save} onKeyDown={(event) => event.key === "Enter" && save()} />
    </div>
  );
};

const VaultBlock = ({ workspaceId, state, onSaved }: { workspaceId: string; state: DirectorState; onSaved: (next: DirectorState) => void }) => {
  const { vault } = state;
  const [root, setRoot] = useState(vault.root);
  useEffect(() => setRoot(vault.root), [vault.root]);
  const save = (patch: Partial<DirectorState["vault"]>) =>
    saveDirectorConfig(workspaceId, { vault: { enabled: vault.enabled, root: vault.root, ...patch } }).then(onSaved, () => notify({ kind: "error", title: "No pude guardar el vault" }));
  const sync = () =>
    syncDirectorVault(workspaceId).then(
      (next) => {
        onSaved(next);
        notify({ kind: "info", title: "Vault sincronizado", body: next.vault.folder });
      },
      (error: unknown) => notify({ kind: "error", title: "No pude escribir el vault", body: error instanceof Error ? error.message : "" }),
    );
  const folders: { key: keyof DirectorState["vault"]["notes"]; label: string }[] = [
    { key: "bugs", label: "Lecciones" },
    { key: "decisions", label: "Decisiones" },
    { key: "features", label: "Archivos" },
    { key: "glossary", label: "Términos" },
    { key: "runs", label: "Corridas" },
  ];
  return (
    <>
      <Row title="Escribir en el vault" hint="Notas de Obsidian enlazadas con [[wikilinks]]; se actualizan al cerrar cada corrida.">
        <Switch isOn={vault.enabled} label="Escribir en el vault" onToggle={() => void save({ enabled: !vault.enabled })} />
      </Row>
      {vault.enabled ? (
        <>
          <div className="dsx-fl">
            <input className="dsx-input is-mono is-bare" value={root} spellCheck={false} aria-label="Carpeta del vault" onChange={(event) => setRoot(event.target.value)} onBlur={() => root !== vault.root && void save({ root })} />
          </div>
          {folders.map((folder) => (
            <div key={folder.key} className="dsx-fl">
              <span className="dsx-fl-name">
                {folder.label} → <span className="dsx-mono">{folder.key}/</span>
              </span>
              <b className="dsx-num">{vault.notes[folder.key]}</b>
            </div>
          ))}
          <div className="dsx-fl">
            <span className="dsx-num">{vault.lastSync ? `Sincronizado ${fecha(vault.lastSync.at)}` : vault.exists ? "Con notas de antes" : "Todavía sin notas"}</span>
            <button type="button" className="dsx-btn is-sm" onClick={() => void sync()}>
              Sincronizar
            </button>
            {vault.exists ? (
              <a className="dsx-btn is-sm" href={`obsidian://open?path=${encodeURIComponent(vault.folder)}`}>
                Abrir en Obsidian
              </a>
            ) : null}
          </div>
        </>
      ) : null}
    </>
  );
};

export const DirectorSection = () => {
  const queryClient = useQueryClient();
  const goToView = useGoToView();
  const workspaces = useQuery(settingsWorkspacesQuery);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const list = workspaces.data ?? [];
  const selected = workspaceId ?? list[0]?.id ?? null;
  const director = useQuery({ ...directorQuery(selected ?? "-"), enabled: selected !== null });
  const onSaved = (next: DirectorState) => queryClient.setQueryData(directorQuery(next.workspaceId).queryKey, next);
  // An ECC analysis finished (or another window changed the director): read it again.
  useLiveEvent("director", () => void queryClient.invalidateQueries({ queryKey: ["workspaces"], predicate: (query) => query.queryKey.includes("director") }));

  if (workspaces.isPending) return <div className="dsx-sk" aria-label="Cargando" />;
  if (!list.length) return <p className="settings-hint">Crea un workspace para configurar su director.</p>;

  const project = list.find((candidate) => candidate.id === selected);
  const state = director.data;
  const save = (patch: Partial<DirectorConfig>) => saveDirectorConfig(selected ?? "", patch).then(onSaved, () => notify({ kind: "error", title: "No pude guardar el cambio" }));

  const band = (
    <div className="dsx-band">
      <label className="dsx-proj">
        <span className="dsx-dot is-live" />
        <span>
          <select value={selected ?? ""} aria-label="Proyecto" onChange={(event) => setWorkspaceId(event.target.value)}>
            {list.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name}
              </option>
            ))}
          </select>
          <small>{selected}</small>
        </span>
      </label>
      <p className="dsx-meta">
        {state?.history[0] ? (
          <>
            Última corrida: <b>{state.history[0].title || "sin título"}</b> {stateWords(state.history[0].state)} el <b className="dsx-num">{fecha(state.history[0].endedAt)}</b>.
          </>
        ) : (
          "Elige «Director» en el selector de modo del composer y cada pedido sigue el ciclo: ubica, reproduce, arregla, verifica y documenta."
        )}
      </p>
      {state?.ecc.installed ? <span className="dsx-chipd">ECC {state.ecc.version}</span> : null}
    </div>
  );

  if (director.isPending) {
    return (
      <div className="dsx">
        {band}
        <div className="dsx-sk" aria-label="Cargando el director" />
      </div>
    );
  }
  if (director.isError || !state) {
    return (
      <div className="dsx">
        {band}
        <div className="dsx-card dsx-err">
          <div>
            <b>No pude leer el director de este proyecto.</b>
            <span>{director.error instanceof Error ? director.error.message : "El servidor no respondió."}</span>
          </div>
          <button type="button" className="dsx-btn is-sm" onClick={() => void director.refetch()}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const { config, ecc } = state;
  const isNew = !state.history.length && !Object.values(state.files).some((file) => file.text.trim());
  const tools: Tool[] = [
    ...state.available.skills.map((skill) => ({ key: `skill:${skill.name}`, id: skill.name, name: skill.name, description: skill.description, kind: skill.kind, origin: skill.origin })),
    ...state.available.agents.map((agent) => ({ key: `agent:${agent.id}`, id: agent.id, name: agent.name, description: agent.description, kind: "agent" as const, origin: agent.origin })),
  ];
  const chosenKeys = new Set([...config.skills.map((name) => `skill:${name}`), ...config.agents.map((id) => `agent:${id}`)]);
  const chosenTools = tools.filter((tool) => chosenKeys.has(tool.key));
  const saveTools = (keys: Set<string>) => {
    const skills = [...keys].filter((key) => key.startsWith("skill:")).map((key) => key.slice("skill:".length));
    const agents = [...keys].filter((key) => key.startsWith("agent:")).map((key) => key.slice("agent:".length));
    void save({ skills, agents });
  };
  const lessonCount = state.files.aprendido.text.split("\n").filter((line) => /→|->/.test(line) && !/s[íi]ntoma\s*(→|->)\s*causa/i.test(line)).length;
  const analysis = ecc.analysis;
  const analyze = () =>
    analyzeDirectorEcc(selected ?? "").then(onSaved, (error: unknown) => notify({ kind: "error", title: "No pude procesar las observaciones", body: error instanceof Error ? error.message : "" }));

  return (
    <div className="dsx">
      {band}
      <RulesCard workspaceId={selected ?? ""} config={config} onSaved={onSaved} />

      {isNew ? (
        <div className="dsx-new">
          <p>
            {project?.name ?? "Este proyecto"} todavía no tiene Director: el primer pedido en modo Director arma el contexto recorriendo el repo. Abajo puedes dejarlo configurado antes.
          </p>
          <button type="button" className="dsx-btn is-dark" onClick={() => void goToView("workspaces")}>
            Abrir un pedido en modo Director
          </button>
        </div>
      ) : null}

      <div className="dsx-spine">
        <Step number={1} title="Ubica" hint="Qué lee antes de tocar código">
          <div className="dsx-grid">
            <div>
              <Row title="Usar las docs del repo" hint="Las lee y las respeta por sobre lo genérico.">
                <Switch isOn={config.useRepoDocs} label="Usar las docs del repo" onToggle={() => void save({ useRepoDocs: !config.useRepoDocs })} />
              </Row>
              <div className="dsx-files">
                {state.repoDocs.length ? state.repoDocs.map((doc) => <span key={doc} className="dsx-file">{doc}</span>) : <span className="dsx-hint">Este repo no trae CLAUDE.md ni docs propias.</span>}
              </div>
            </div>
            <div>
              <FileLine workspaceId={selected ?? ""} fileKey="contexto" state={state} meta={`${sizeOf(state.files.contexto.text)} · stack, comandos y estructura`} onSaved={onSaved} />
            </div>
          </div>
        </Step>

        <Step number={2} title="Reproduce" hint="Lo que ya aprendió de este proyecto" isLive={Boolean(analysis?.running)}>
          {ecc.installed ? (
            <>
              <Row title="Instintos de ECC" tag="Opcional" hint="Suma al pedido lo que el observador de ECC aprendió de este proyecto (confianza 0,5 o más).">
                <Switch isOn={config.ecc.instincts} label="Instintos de ECC" onToggle={() => void save({ ecc: { ...config.ecc, instincts: !config.ecc.instincts } })} />
              </Row>
              {config.ecc.instincts ? (
                analysis?.running ? (
                  <div className="dsx-proc">
                    <span className="dsx-spin" />
                    <span>
                      Procesando <b className="dsx-num">{ecc.project?.observations ?? 0}</b> observaciones con Haiku · desde las <span className="dsx-num">{hora(analysis.startedAt)}</span>
                    </span>
                    <span className="dsx-bar">
                      <i />
                    </span>
                  </div>
                ) : (
                  <div className="dsx-fl">
                    <span>
                      {ecc.project
                        ? `${ecc.project.observations} observaciones · ${ecc.instincts.length} ${ecc.instincts.length === 1 ? "instinto" : "instintos"}`
                        : "ECC todavía no observó este proyecto (solo registra los repos donde el plugin estuvo activo)."}
                    </span>
                    {ecc.project ? (
                      <button type="button" className="dsx-btn is-sm" onClick={() => void analyze()}>
                        Procesar con Haiku
                      </button>
                    ) : null}
                  </div>
                )
              ) : null}
              {config.ecc.instincts && analysis?.error && !analysis.running ? (
                <div className="dsx-inline-err">
                  <b>No se pudieron procesar las observaciones.</b>
                  <span className="dsx-stderr">{analysis.error}</span>
                </div>
              ) : null}
              {config.ecc.instincts && ecc.instincts.length ? (
                <div className="dsx-instincts">
                  {ecc.instincts.map((instinct) => (
                    <div key={instinct.id} className="dsx-instinct">
                      <span className="dsx-conf" title={`Confianza ${instinct.confidence.toFixed(2)}`}>
                        <i style={{ width: `${Math.round(instinct.confidence * 100)}%` }} />
                      </span>
                      <span>
                        <b>{instinct.trigger || instinct.id}</b>
                        <span>{instinct.action}</span>
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <Row title="ECC no está instalado" hint="Instala el plugin ecc@ecc para sumar sus instintos, su verificación y su aprendizaje al Director." />
          )}
        </Step>

        <Step number={3} title="Arregla" hint="Con qué herramientas trabaja y en quién delega">
          <div className="dsx-tools">
            <h6>Herramientas elegidas · {chosenTools.length}</h6>
            <div className="dsx-tchips">
              {chosenTools.map((tool) => (
                <span key={tool.key} className="dsx-tchip">
                  <b>{tool.kind === "comando" ? `/${tool.name}` : tool.name}</b>
                  <em>{tool.kind === "agent" ? "subagente" : tool.kind}</em>
                  <button
                    type="button"
                    aria-label={`Quitar ${tool.name}`}
                    onClick={() => {
                      const next = new Set(chosenKeys);
                      next.delete(tool.key);
                      saveTools(next);
                    }}
                  >
                    <CloseX />
                  </button>
                </span>
              ))}
              <button type="button" className="dsx-btn is-sm" onClick={() => setIsSheetOpen(true)}>
                Agregar…
              </button>
            </div>
            {!chosenTools.length ? <span className="dsx-hint">Ninguna todavía: el Director igual ve las del proyecto. Las que agregues las usa cuando el pedido calce.</span> : null}
          </div>
          {ecc.installed ? (
            <Row title="Agentes y skills de ECC" tag="Recomendado" hint={`Suma ${state.available.agents.filter((agent) => agent.origin === "ecc").length || 67} agentes y casi 300 skills de ECC al catálogo. Solo usa los que agregues.`}>
              <Switch isOn={config.ecc.sources} label="Agentes y skills de ECC" onToggle={() => void save({ ecc: { ...config.ecc, sources: !config.ecc.sources } })} />
            </Row>
          ) : null}
        </Step>

        <Step number={4} title="Verifica" hint="Antes de dar algo por hecho">
          <div className="dsx-grid">
            <VerifyField workspaceId={selected ?? ""} config={config} onSaved={onSaved} />
            <div>
              {ecc.installed ? (
                <Row title="verification-loop de ECC" tag="Recomendado" hint="Build, tipos, lint, pruebas, seguridad y revisión del diff, además de tu comando.">
                  <Switch isOn={config.ecc.verify} label="verification-loop de ECC" onToggle={() => void save({ ecc: { ...config.ecc, verify: !config.ecc.verify } })} />
                </Row>
              ) : (
                <Row title="Sin ECC" hint="Verifica con tu comando o con las pruebas que encuentre." />
              )}
            </div>
          </div>
        </Step>

        <Step number={5} title="Documenta" hint="Qué deja escrito al cerrar">
          <div className="dsx-grid">
            <div>
              <Row title="Actualizar el progreso" hint="Qué hizo y qué quedó pendiente.">
                <Switch isOn={config.updateDocs} label="Actualizar el progreso" onToggle={() => void save({ updateDocs: !config.updateDocs })} />
              </Row>
              {ecc.installed ? (
                <Row title="Aprender al cerrar (/learn)" tag="Recomendado" hint="Síntoma → causa → arreglo en APRENDIDO.">
                  <Switch isOn={config.ecc.learn} label="Aprender al cerrar" onToggle={() => void save({ ecc: { ...config.ecc, learn: !config.ecc.learn } })} />
                </Row>
              ) : null}
              <FileLine workspaceId={selected ?? ""} fileKey="progreso" state={state} meta={sizeOf(state.files.progreso.text)} onSaved={onSaved} />
              <FileLine workspaceId={selected ?? ""} fileKey="aprendido" state={state} meta={`${lessonCount} ${lessonCount === 1 ? "lección" : "lecciones"}`} onSaved={onSaved} />
            </div>
            <div>
              <VaultBlock workspaceId={selected ?? ""} state={state} onSaved={onSaved} />
            </div>
          </div>
        </Step>
      </div>

      <div className="dsx-card dsx-history">
        <div className="dsx-history-h">
          <h4>Historial</h4>
          <span className="dsx-sp" />
          <button type="button" className="dsx-linkb" onClick={() => void goToView("director")}>
            {state.history.length > HISTORY_SHOWN ? `Ver las ${state.history.length} en la vista Director` : "Abrir la vista Director"}
          </button>
        </div>
        {state.history.length ? (
          <div className="dsx-mx">
            <span className="dsx-hd">Corrida</span>
            {HISTORY_STEPS.map(({ step, label }) => (
              <span key={step} className="dsx-hd dsx-hd-step">
                {label}
              </span>
            ))}
            <span className="dsx-hd">Archivos</span>
            {state.history.slice(0, HISTORY_SHOWN).map((run) => (
              <span key={run.runId} style={{ display: "contents" }}>
                <span className="dsx-tt">
                  <b>{run.title || "(sin título)"}</b>
                  <time>
                    {fecha(run.endedAt)} · {stateWords(run.state)}
                  </time>
                </span>
                {HISTORY_STEPS.map(({ step, label }) => (
                  <span key={step} className="dsx-c dsx-step-cell" title={stepTitle(run, step, label)}>
                    <span className={`dsx-dot is-${stepDot(run, step)}`} />
                  </span>
                ))}
                <span className="dsx-c dsx-num" title={run.files.map((file) => file.path.split("/").pop()).join(", ")}>
                  {run.files.length}
                </span>
              </span>
            ))}
          </div>
        ) : (
          <p className="dsx-hint">Todavía no hay pedidos en modo Director en este proyecto.</p>
        )}
      </div>

      {isSheetOpen ? (
        <ToolSheet
          tools={tools}
          chosen={chosenKeys}
          onClose={() => setIsSheetOpen(false)}
          onAdd={(keys) => {
            saveTools(keys);
            setIsSheetOpen(false);
          }}
        />
      ) : null}
    </div>
  );
};
