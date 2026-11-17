import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { notify } from "@/components/notify/notify";
import { useShowRun } from "@/components/side-panel/use-show-run";
import { useLiveEvent } from "@/live/use-live-event";
import { settingsWorkspacesQuery } from "../general/general-queries";
import {
  applyPotetoRules,
  convertPotetoError,
  type PotetoEntry,
  type PotetoGlobalRule,
  type PotetoRuleCount,
  type PotetoState,
  potetoQuery,
  removePotetoEntry,
  removePotetoGlobalRule,
  runPotetoLint,
  savePotetoCommand,
  setPotetoAutoApply,
} from "./poteto-queries";
import { PresetsCard, QaCard, SuggestionsCard, VerifyCard } from "./poteto-practices";
import { CloseIcon, errorText, isLiveState, runOptions, since, SwitchRow } from "./poteto-shared";
import "@/styles/poteto-section.css";

// Ajustes → Poteto («De slop a oro», la charla de Lauren): each mistake an agent makes is fixed once, as a
// deterministic check, not as one more line in AGENTS.md. Describe the mistake, a session writes the rule and cleans
// the old cases, and the repo's lint shows how often each rule still fires. The user's own rules go with them to every
// project: a new workspace gets them applied by a session as soon as it is created (server.mjs).

const POLL_MS = 2000;
const RULES_SHOWN = 12;

// "no-restricted-syntax (useEffect)" against the linter's "eslint(no-restricted-syntax)": the first word decides.
const hitsFor = (rule: string | null, rules: PotetoRuleCount[]) => {
  const word = rule?.match(/[\w@/-]+/)?.[0];
  if (!word) return null;
  return rules.filter((candidate) => candidate.rule.includes(word)).reduce((sum, candidate) => sum + candidate.count, 0);
};

const isWorking = (entry: PotetoEntry) => isLiveState(entry.runState);

const GLOBAL_STATUS: Record<PotetoGlobalRule["status"], { label: string; tone: string }> = {
  pending: { label: "Falta en este proyecto", tone: "is-warn" },
  applying: { label: "Aplicando", tone: "is-run" },
  applied: { label: "Aplicada", tone: "is-ok" },
  unreported: { label: "Sin regla reportada", tone: "is-warn" },
};

const GlobalStatus = ({ rule }: { rule: PotetoGlobalRule }) => {
  if (rule.status === "applied" && rule.appliedRule && /^no aplica/i.test(rule.appliedRule)) return <span className="pt-pill">No aplica acá</span>;
  if (rule.status === "applied" && rule.appliedRule) return <code className="pt-rule">{rule.appliedRule}</code>;
  const { label, tone } = GLOBAL_STATUS[rule.status];
  return (
    <span className={`pt-pill ${tone}`}>
      {rule.status === "applying" ? <i className="pt-spin" aria-hidden="true" /> : null}
      {label}
    </span>
  );
};

const GlobalCard = ({ state, onSaved, onRun }: { state: PotetoState; onSaved: (next: PotetoState) => void; onRun: (run: Awaited<ReturnType<typeof applyPotetoRules>>) => void }) => {
  const [isApplying, setIsApplying] = useState(false);
  const { rules, autoApply } = state.global;
  const pending = rules.filter((rule) => rule.status === "pending").length;
  const apply = async () => {
    setIsApplying(true);
    try {
      onRun(await applyPotetoRules(state.workspaceId, runOptions()));
    } catch (failure) {
      notify({ kind: "error", title: "No pude aplicar tus reglas", body: errorText(failure) });
    } finally {
      setIsApplying(false);
    }
  };
  const toggleAuto = () => void setPotetoAutoApply(state.workspaceId, !autoApply).then(onSaved, () => notify({ kind: "error", title: "No pude guardar el ajuste" }));
  const remove = (ruleId: string) => void removePotetoGlobalRule(state.workspaceId, ruleId).then(onSaved);
  return (
    <section className="pt-card pt-global">
      <header className="pt-head">
        <span className="pt-head-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
          </svg>
        </span>
        <div>
          <h3>Mis reglas</h3>
          <p>Te siguen a todos tus proyectos. Cada workspace nuevo arranca con ellas.</p>
        </div>
        {rules.length ? (
          <button type="button" className="pt-btn is-pri" disabled={!pending || isApplying} onClick={() => void apply()}>
            {isApplying ? "Abriendo sesión…" : pending ? `Aplicar ${pending} ${pending === 1 ? "pendiente" : "pendientes"}` : "Todas aplicadas"}
          </button>
        ) : null}
      </header>
      {rules.length ? (
        <ul className="pt-entries">
          {rules.map((rule) => (
            <li key={rule.id} className="pt-entry" data-working={rule.status === "applying" || undefined}>
              <div className="pt-entry-main">
                <p className="pt-entry-error">
                  {state.presets.find((preset) => preset.id === rule.presetId)?.title ?? rule.error}
                  {rule.presetId ? <span className="pt-pill pt-base-tag">Base</span> : null}
                </p>
                <div className="pt-entry-meta">
                  <GlobalStatus rule={rule} />
                  <span className="pt-when">{since(rule.createdAt)}</span>
                </div>
              </div>
              <div className="pt-entry-actions">
                <button type="button" className="pt-icon" aria-label="Quitar de mis reglas" title="Quitar de mis reglas (los proyectos que ya la tienen la conservan)" onClick={() => remove(rule.id)}>
                  <CloseIcon />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="pt-entries is-empty">
          <li className="pt-entry">
            <div className="pt-entry-main">
              <p className="pt-entry-error pt-dim">Todavía no guardas reglas para todos tus proyectos. Al convertir un error, deja marcado «Usar en todos mis proyectos».</p>
            </div>
          </li>
        </ul>
      )}
      <SwitchRow isOn={autoApply} title="Aplicar solas al crear un workspace" detail="Si el repo tiene linter, se abre una sesión que las escribe y limpia los casos." onToggle={toggleAuto} />
    </section>
  );
};

const EntryRow = ({ entry, hits, onOpen, onRemove }: { entry: PotetoEntry; hits: number | null; onOpen: () => void; onRemove: () => void }) => (
  <li className="pt-entry" data-working={isWorking(entry) || undefined}>
    <div className="pt-entry-main">
      <p className="pt-entry-error">{entry.error}</p>
      <div className="pt-entry-meta">
        {entry.globalId ? <span className="pt-pill is-global">Mis reglas</span> : null}
        {entry.rule ? (
          <code className="pt-rule">{entry.rule}</code>
        ) : isWorking(entry) ? (
          <span className="pt-pill is-run">
            <i className="pt-spin" aria-hidden="true" />
            Escribiendo la regla
          </span>
        ) : (
          <span className="pt-pill is-warn">Sin regla reportada</span>
        )}
        {entry.rule && hits !== null ? <span className={hits ? "pt-pill is-warn" : "pt-pill is-ok"}>{hits ? `Salta ${hits} ${hits === 1 ? "vez" : "veces"}` : "Sin casos"}</span> : null}
        <span className="pt-when">{since(entry.createdAt)}</span>
      </div>
    </div>
    <div className="pt-entry-actions">
      {entry.sessionId ? (
        <button type="button" className="pt-btn is-sm" onClick={onOpen}>
          Ver sesión
        </button>
      ) : null}
      <button type="button" className="pt-icon" aria-label="Quitar de la lista" title="Quitar de la lista (la regla queda en el repo)" onClick={onRemove}>
        <CloseIcon />
      </button>
    </div>
  </li>
);

const LintCard = ({ state, onSaved }: { state: PotetoState; onSaved: (next: PotetoState) => void }) => {
  const { lastRun, detected } = state;
  const placeholder = detected.command || "npx eslint .";
  const run = () => runPotetoLint(state.workspaceId).then(onSaved, (error: unknown) => notify({ kind: "error", title: "No pude correr el lint", body: errorText(error) }));
  const saveCommand = (command: string) => {
    if (command.trim() === state.command) return;
    void savePotetoCommand(state.workspaceId, command).then(onSaved, () => notify({ kind: "error", title: "No pude guardar el comando" }));
  };
  const potetoWords = state.entries.flatMap((entry) => entry.rule?.match(/[\w@/-]+/)?.[0] ?? []);
  const rules = lastRun?.rules.slice(0, RULES_SHOWN) ?? [];
  const top = rules[0]?.count ?? 1;
  return (
    <section className="pt-card">
      <header className="pt-head">
        <span className="pt-head-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path d="M4 19V9M10 19V5M16 19v-7M21 19H3" />
          </svg>
        </span>
        <div>
          <h3>Lint del repo</h3>
          <p>{detected.tool ? `Detecté ${detected.tool === "script" ? "un script de lint" : detected.tool} en ${detected.cwd}.` : "No detecté un linter: escribe el comando."}</p>
        </div>
        <button type="button" className="pt-btn" disabled={state.isRunning} onClick={() => void run()}>
          {state.isRunning ? (
            <>
              <i className="pt-spin" aria-hidden="true" />
              Revisando
            </>
          ) : (
            "Revisar ahora"
          )}
        </button>
      </header>
      <label className="pt-command">
        <span>Comando</span>
        <input
          key={`${state.workspaceId}:${state.command}`}
          defaultValue={state.command}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          onBlur={(event) => saveCommand(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </label>
      {lastRun ? (
        <>
          <div className="pt-summary">
            <b className="pt-num">{lastRun.total}</b>
            <span>{lastRun.total === 1 ? "problema" : "problemas"}</span>
            <span className="pt-dim">
              · {lastRun.rules.length} {lastRun.rules.length === 1 ? "regla" : "reglas"} · {((lastRun.endedAt - lastRun.startedAt) / 1000).toFixed(1)} s · {since(lastRun.endedAt)}
            </span>
          </div>
          {lastRun.error ? (
            <div className="pt-error">
              <b>{lastRun.error}</b>
              <pre>{lastRun.tail.slice(-1200)}</pre>
            </div>
          ) : null}
          {rules.length ? (
            <ul className="pt-rules">
              {rules.map((rule) => (
                <li key={rule.rule} className="pt-rule-row">
                  <i className={`pt-sev is-${rule.severity}`} aria-label={rule.severity === "error" ? "Error" : "Aviso"} />
                  <span className="pt-rule-name">
                    <code>{rule.rule}</code>
                    {potetoWords.some((word) => rule.rule.includes(word)) ? <span className="pt-tag">Poteto</span> : null}
                  </span>
                  <span className="pt-bar" aria-hidden="true">
                    <i style={{ width: `${Math.max(4, (rule.count / top) * 100)}%` }} />
                  </span>
                  <span className="pt-num">{rule.count}</span>
                </li>
              ))}
            </ul>
          ) : !lastRun.error ? (
            <p className="pt-clean">El lint pasa limpio.</p>
          ) : null}
        </>
      ) : (
        <ul className="pt-rules is-empty" aria-label="Sin revisar todavía">
          <li className="pt-rule-row">
            <i className="pt-sev" />
            <span className="pt-dim">Corre «Revisar ahora» para ver cuántas veces salta cada regla.</span>
          </li>
        </ul>
      )}
    </section>
  );
};

export const PotetoSection = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const showRun = useShowRun();
  const workspaces = useQuery(settingsWorkspacesQuery);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [example, setExample] = useState("");
  const [isGlobal, setIsGlobal] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const list = workspaces.data ?? [];
  const selected = workspaceId ?? list[0]?.id ?? null;
  const poteto = useQuery({
    ...potetoQuery(selected ?? "-"),
    enabled: selected !== null,
    refetchInterval: (query) => {
      const data = query.state.data;
      const isBusy = data?.isRunning || data?.entries.some((entry) => isWorking(entry) || (!entry.rule && !entry.sessionId)) || data?.qa.rounds.some((round) => isLiveState(round.runState));
      return isBusy ? POLL_MS : false;
    },
  });
  const onSaved = (next: PotetoState) => queryClient.setQueryData(potetoQuery(next.workspaceId).queryKey, next);
  useLiveEvent("poteto", () => void queryClient.invalidateQueries({ queryKey: ["workspaces"], predicate: (query) => query.queryKey.includes("poteto") }));

  if (workspaces.isPending) return <div className="pt-sk" aria-label="Cargando" />;
  if (!list.length) return <p className="settings-hint">Crea un workspace para usar Poteto.</p>;

  const state = poteto.data;
  const convert = async () => {
    if (!selected || !error.trim() || isSending) return;
    setIsSending(true);
    try {
      const run = await convertPotetoError(selected, { error, example, global: isGlobal, ...runOptions() });
      setError("");
      setExample("");
      void poteto.refetch();
      showRun(run);
    } catch (failure) {
      notify({ kind: "error", title: "No pude abrir la sesión", body: errorText(failure) });
    } finally {
      setIsSending(false);
    }
  };
  const remove = (entryId: string) => selected && void removePotetoEntry(selected, entryId).then(onSaved);
  const converted = state?.entries.filter((entry) => entry.rule && !/^no aplica/i.test(entry.rule)).length ?? 0;
  // The trust pyramid from the talk, from the top: what is left to the human rests on the layers below it.
  const presetsOn = state?.presets.filter((preset) => preset.isOn).length ?? 0;
  const layers = [
    { name: "Revisión humana", detail: state?.evidence.length ? `${state.evidence.length} ${state.evidence.length === 1 ? "prueba" : "pruebas"} para mirar` : "Miras evidencia, no diffs", isOn: Boolean(state?.evidence.length) },
    { name: "Verificación en ejecución", detail: [state?.verify.enabled ? "Prueba en navegador" : "", state?.qa.onRelease ? "QA por release" : ""].filter(Boolean).join(" · ") || "Apagada", isOn: Boolean(state?.verify.enabled || state?.qa.onRelease) },
    { name: "Análisis estático", detail: `${converted} ${converted === 1 ? "regla" : "reglas"} en el repo${state?.lastRun ? ` · ${state.lastRun.total} avisos` : ""}`, isOn: converted > 0 },
    { name: "Restricciones en el código", detail: `${presetsOn} ${presetsOn === 1 ? "regla base" : "reglas base"} · ${state?.global.rules.length ?? 0} mis reglas`, isOn: presetsOn > 0 },
  ];

  return (
    <div className="pt">
      <div className="pt-band">
        <div className="pt-band-top">
          <div className="pt-brand">
            <span className="pt-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20">
                <path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6L12 3Z" />
                <path d="m8.8 12.2 2.2 2.2 4.4-4.6" />
              </svg>
            </span>
            <div>
              <h2>
                Poteto <span>by Grok</span>
              </h2>
              <p className="pt-thesis">Cada error de un agente se corrige una sola vez: queda como regla de lint, test o tipo, y el check lo frena en cada cambio.</p>
            </div>
          </div>
          <label className="pt-proj">
            <select value={selected ?? ""} aria-label="Proyecto" onChange={(event) => setWorkspaceId(event.target.value)}>
              {list.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </select>
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </label>
        </div>
        <ol className="pt-pyramid" aria-label="Pirámide de confianza">
          {layers.map((layer, index) => (
            <li key={layer.name} className={layer.isOn ? "is-on" : undefined} style={{ "--pt-layer": index } as React.CSSProperties}>
              <i aria-hidden="true" />
              <b>{layer.name}</b>
              <span>{layer.detail}</span>
            </li>
          ))}
        </ol>
        <p className="pt-motto">Escribe las restricciones en el código, no en la documentación.</p>
      </div>

      {state?.suggestions.length ? <SuggestionsCard state={state} onOpen={(sessionId) => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: state.workspaceId, sessionId } })} /> : null}

      <section className="pt-card pt-convert">
        <header className="pt-head">
          <span className="pt-head-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </span>
          <div>
            <h3>Convertir un error en regla</h3>
            <p>Lo que le corregiste a un agente, para que ningún otro lo repita.</p>
          </div>
        </header>
        <ol className="pt-steps">
          <li>Busca los casos en el repo</li>
          <li>Escribe la regla con el arreglo en el mensaje</li>
          <li>Limpia los viejos y corre el lint</li>
        </ol>
        <textarea className="pt-area" rows={3} value={error} placeholder="Qué hizo mal el agente. Ej.: usó useEffect para copiar props al estado en vez de calcularlas al renderizar." onChange={(event) => setError(event.target.value)} />
        <textarea className="pt-area is-mono" rows={2} value={example} placeholder="Ejemplo o archivo (opcional): src/components/foo.tsx:42" spellCheck={false} onChange={(event) => setExample(event.target.value)} />
        <div className="pt-actions">
          <label className="pt-check">
            <input type="checkbox" checked={isGlobal} onChange={(event) => setIsGlobal(event.target.checked)} />
            <span>
              Usar en todos mis proyectos <span className="pt-dim">· modelo y acceso del composer</span>
            </span>
          </label>
          <button type="button" className="pt-btn is-pri" disabled={!error.trim() || isSending || !selected} onClick={() => void convert()}>
            {isSending ? "Abriendo sesión…" : "Convertir en regla"}
          </button>
        </div>
      </section>

      {poteto.isPending ? (
        <div className="pt-sk" aria-label="Cargando Poteto" />
      ) : poteto.isError || !state ? (
        <div className="pt-card pt-failed">
          <div>
            <b>No pude leer Poteto de este proyecto.</b>
            <span>{poteto.error ? errorText(poteto.error) : "El servidor no respondió."}</span>
          </div>
          <button type="button" className="pt-btn is-sm" onClick={() => void poteto.refetch()}>
            Reintentar
          </button>
        </div>
      ) : (
        <>
          <p className="pt-group">Reglas</p>
          <PresetsCard state={state} onSaved={onSaved} />
          <GlobalCard state={state} onSaved={onSaved} onRun={(run) => {
              void poteto.refetch();
              showRun(run);
            }} />
          <section className="pt-card">
            <header className="pt-head">
              <span className="pt-head-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18">
                  <rect x="4" y="4" width="16" height="16" rx="5" />
                  <path d="m8.5 12 2.4 2.4 4.6-4.8" />
                </svg>
              </span>
              <div>
                <h3>Errores convertidos</h3>
                <p>Lo que ya no tienes que volver a corregir.</p>
              </div>
            </header>
            {state.entries.length ? (
              <ul className="pt-entries">
                {state.entries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    hits={state.lastRun ? hitsFor(entry.rule, state.lastRun.rules) : null}
                    onOpen={() => entry.sessionId && void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: state.workspaceId, sessionId: entry.sessionId } })}
                    onRemove={() => remove(entry.id)}
                  />
                ))}
              </ul>
            ) : (
              <ul className="pt-entries is-empty">
                <li className="pt-entry">
                  <div className="pt-entry-main">
                    <p className="pt-entry-error pt-dim">Todavía no hay errores convertidos. El próximo que le corrijas a un agente, conviértelo arriba.</p>
                  </div>
                </li>
              </ul>
            )}
          </section>
          <p className="pt-group">Pruebas</p>
          <VerifyCard state={state} onSaved={onSaved} />
          <QaCard
            state={state}
            onSaved={onSaved}
            onRun={(run) => {
              void poteto.refetch();
              showRun(run);
            }}
            onOpen={(sessionId) => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: state.workspaceId, sessionId } })}
          />
          <p className="pt-group">Lint</p>
          <LintCard state={state} onSaved={onSaved} />
        </>
      )}
    </div>
  );
};
