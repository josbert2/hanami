import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { AddIcon, CopyIcon, FlashIcon, PauseIcon, PlayIcon, RotateIcon, SendIcon, TickIcon, TrashIcon } from "./bot-icons";
import type { Bot } from "./bots-query";

// Webhooks del bot (como en Orca): cada hook tiene una URL con su clave; cualquier herramienta o script que le haga
// POST despierta al bot con lo que le pediste y el cuerpo que llegó. Aquí se crean, se pausan, se rotan y se prueban.

interface HookCall {
  at: number;
  status: "delivered" | "rejected" | "paused" | "duplicate";
  test?: boolean;
}

export interface BotHook {
  id: string;
  name: string;
  prompt: string;
  key: string;
  paused: boolean;
  createdAt: number;
  oldKeyUntil: number | null;
  calls: HookCall[];
}

const hooksKey = (botId: string) => ["bot-hooks", botId] as const;

const CALL_LABELS: Record<HookCall["status"], string> = { delivered: "Entregada", rejected: "Rechazada: clave incorrecta", paused: "En pausa", duplicate: "Duplicada" };

const timeAgo = (at: number) => {
  const minutes = Math.round((Date.now() - at) / 60_000);
  if (minutes < 1) return "recién";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `hace ${hours} h` : new Date(at).toLocaleDateString("es", { day: "numeric", month: "short" });
};

const hookUrl = (hook: BotHook) => `${location.origin}/api/hooks/${hook.id}?key=${hook.key}`;

const CopyButton = ({ text, label }: { text: string; label: string }) => {
  const [isCopied, setIsCopied] = useState(false);
  return (
    <button
      type="button"
      className="bot-hook-icon"
      aria-label={label}
      title={label}
      onClick={() => {
        void navigator.clipboard.writeText(text);
        setIsCopied(true);
        window.setTimeout(() => setIsCopied(false), 1400);
      }}
    >
      {isCopied ? <TickIcon /> : <CopyIcon />}
    </button>
  );
};

const HookCard = ({ bot, hook, onSave }: { bot: Bot; hook: BotHook; onSave: (hooks: BotHook[]) => void }) => {
  const [isRotating, setIsRotating] = useState(false);
  const [keepOld, setKeepOld] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const base = `/bots/${bot.id}/hooks/${hook.id}`;
  const pause = useMutation({ mutationFn: () => apiRequest<{ hooks: BotHook[] }>(base, { method: "PATCH", body: { paused: !hook.paused } }), onSuccess: (result) => onSave(result.hooks) });
  const rotate = useMutation({
    mutationFn: () => apiRequest<{ hooks: BotHook[] }>(`${base}/rotar`, { method: "POST", body: { keepOld } }),
    onSuccess: (result) => {
      setIsRotating(false);
      onSave(result.hooks);
    },
  });
  const remove = useMutation({ mutationFn: () => apiRequest<{ hooks: BotHook[] }>(base, { method: "DELETE" }), onSuccess: (result) => onSave(result.hooks) });
  const test = useMutation({ mutationFn: () => apiRequest<{ hooks: BotHook[] }>(`${base}/prueba`, { method: "POST" }), onSuccess: (result) => onSave(result.hooks) });
  const state = hook.paused ? "En pausa" : hook.calls.length ? "Recibiendo" : "Sin llamadas";
  const curl = `curl -X POST '${hookUrl(hook)}' -H 'Content-Type: application/json' -d '{"evento":"prueba"}'`;

  return (
    <li className="bot-hook">
      <header>
        <span className="bot-hook-mark">
          <FlashIcon />
        </span>
        <span className="bot-hook-title">
          <strong>{hook.name}</strong>
          <em>{hook.prompt}</em>
        </span>
        <span className={`bot-hook-state is-${hook.paused ? "paused" : hook.calls.length ? "on" : "idle"}`}>{state}</span>
      </header>

      <div className="bot-hook-url">
        <code>{hookUrl(hook)}</code>
        <CopyButton text={hookUrl(hook)} label="Copiar URL" />
      </div>
      {hook.oldKeyUntil ? <p className="bot-hook-note">La clave anterior sigue sirviendo hasta las {new Date(hook.oldKeyUntil).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })} de mañana.</p> : null}

      <div className="bot-hook-actions">
        <button type="button" onClick={() => test.mutate()} disabled={test.isPending || hook.paused}>
          <SendIcon />
          Enviar una llamada de prueba
        </button>
        <button type="button" onClick={() => pause.mutate()} disabled={pause.isPending}>
          {hook.paused ? <PlayIcon /> : <PauseIcon />}
          {hook.paused ? "Reanudar" : "Pausar"}
        </button>
        <button type="button" onClick={() => setIsRotating((value) => !value)}>
          <RotateIcon />
          Rotar clave
        </button>
        <button type="button" className="is-danger" onClick={() => setIsDeleting(true)}>
          <TrashIcon />
          Borrar
        </button>
      </div>

      {isRotating ? (
        <div className="bot-hook-confirm">
          <label>
            <input type="checkbox" checked={keepOld} onChange={(event) => setKeepOld(event.target.checked)} />
            Mantener la clave anterior 24 horas
          </label>
          <button type="button" className="bot-app-add" onClick={() => rotate.mutate()} disabled={rotate.isPending}>
            Rotar
          </button>
        </div>
      ) : null}
      {isDeleting ? (
        <div className="bot-hook-confirm is-danger">
          <span>Las herramientas que llaman a esta URL dejarán de despertar a {bot.name}.</span>
          <button type="button" className="bot-apps-url-cancel" onClick={() => setIsDeleting(false)}>
            Cancelar
          </button>
          <button type="button" className="bot-hook-delete" onClick={() => remove.mutate()} disabled={remove.isPending}>
            Borrar hook
          </button>
        </div>
      ) : null}

      <details className="bot-hook-how">
        <summary>Cómo llamar</summary>
        <p>Cualquier herramienta o script puede hacer POST a la URL. La clave también puede ir en el header x-hook-key, y si mandas x-hook-delivery con un id, las repetidas se ignoran.</p>
        <div className="bot-hook-url">
          <code>{curl}</code>
          <CopyButton text={curl} label="Copiar comando" />
        </div>
      </details>

      <section className="bot-hook-calls">
        <h4>Llamadas recientes</h4>
        {hook.calls.length ? (
          <ul>
            {hook.calls.slice(0, 6).map((call) => (
              <li key={call.at} className={`is-${call.status}`}>
                <i />
                <span>
                  {CALL_LABELS[call.status]}
                  {call.test ? " · prueba" : ""}
                </span>
                <time>{timeAgo(call.at)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p>Todavía no llegó ninguna.</p>
        )}
      </section>
    </li>
  );
};

export const BotHooks = ({ bot }: { bot: Bot }) => {
  const queryClient = useQueryClient();
  const hooks = useQuery({ queryKey: hooksKey(bot.id), queryFn: () => apiRequest<{ hooks: BotHook[] }>(`/bots/${bot.id}/hooks`).then((result) => result.hooks), refetchInterval: 5000 });
  const save = (result: BotHook[]) => queryClient.setQueryData(hooksKey(bot.id), result);
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const create = useMutation({
    mutationFn: () => apiRequest<{ hooks: BotHook[] }>(`/bots/${bot.id}/hooks`, { method: "POST", body: { name, prompt } }),
    onSuccess: (result) => {
      save(result.hooks);
      setIsCreating(false);
      setName("");
      setPrompt("");
    },
  });
  const list = hooks.data ?? [];
  const showForm = isCreating || (hooks.isSuccess && !list.length);

  return (
    <div className="bot-hooks">
      <header className="bot-hooks-head">
        <div>
          <h3>Webhooks</h3>
          <p>Una URL que despierta a {bot.name} cuando algo pasa afuera: un deploy, un formulario, un aviso de pago.</p>
        </div>
        {list.length && !isCreating ? (
          <button type="button" className="bot-app-add" onClick={() => setIsCreating(true)}>
            <AddIcon />
            Nuevo hook
          </button>
        ) : null}
      </header>

      {showForm ? (
        <form
          className="bot-hooks-form"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre, por ejemplo «Deploy terminado»" aria-label="Nombre del hook" autoFocus />
          <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Qué hace el bot cuando llega una llamada. Por ejemplo: revisa el deploy y avísame si algo falló." aria-label="Qué hace el bot" rows={3} />
          {create.error ? <p className="bot-apps-error">{create.error.message}</p> : null}
          <div>
            {list.length ? (
              <button type="button" className="bot-apps-url-cancel" onClick={() => setIsCreating(false)}>
                Cancelar
              </button>
            ) : null}
            <button type="submit" className="bot-app-add" disabled={!name.trim() || !prompt.trim() || create.isPending}>
              Crear hook
            </button>
          </div>
        </form>
      ) : null}

      {list.length ? (
        <ul className="bot-hooks-list">
          {list.map((hook) => (
            <HookCard key={hook.id} bot={bot} hook={hook} onSave={save} />
          ))}
        </ul>
      ) : null}
    </div>
  );
};
