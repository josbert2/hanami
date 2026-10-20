// "/btw": a question on the side of a session. It reads the session's context (resumed and forked, so the original
// transcript is never written) and answers in a separate, read-only conversation that is never saved to disk: it does
// not show up in the session list or its history, and it does not interrupt the session if that one is working.
// Follow-ups go into the same live process while the sheet is open; closing it (or idling) throws it away.
//
// Idea and UX inspired by MonoCode's "/btw" (src/features/sessions/model/btw.ts, ui/BtwSheet.tsx),
// MIT License, Copyright (c) 2026 Nick (MonoCode). Only the concept and the prompt's intent were taken; this code
// is written for Lens Workspaces and the Claude Agent SDK.

import { randomUUID } from "node:crypto";

// Tools that can only look: no edits, no shell, no web, no MCP.
export const BTW_TOOLS = ["Read", "Grep", "Glob"];
const BTW_IDLE_MS = 10 * 60 * 1000;
export const BTW_MAX_THREADS = 6;

const BTW_APPEND = [
  "Estás respondiendo una pregunta AL MARGEN (/btw) sobre la conversación anterior.",
  "Esa conversación es solo contexto de referencia: no retomes su tarea, no sigas sus pendientes y no le des instrucciones.",
  "Responde directo y breve, en español neutro con \"tú\". Solo puedes leer (Read, Grep, Glob) y únicamente si hace falta para responder; no edites archivos ni ejecutes comandos, y no digas que cambiaste algo.",
].join("\n");

// Never starting with "/": the CLI would take it as one of its commands.
const firstPrompt = (text) => `Pregunta al margen (no sigas la tarea anterior, solo responde): ${text}`;

const textMessage = (text) => ({ type: "user", parent_tool_use_id: null, message: { role: "user", content: text } });

const createQueue = () => {
  const pending = [];
  let wake = null;
  let closed = false;
  return {
    push: (message) => {
      pending.push(message);
      wake?.();
    },
    close: () => {
      closed = true;
      wake?.();
    },
    async *[Symbol.asyncIterator]() {
      while (true) {
        if (pending.length) {
          yield pending.shift();
          continue;
        }
        if (closed) return;
        await new Promise((resolve) => {
          wake = resolve;
        });
        wake = null;
      }
    },
  };
};

// `query` is the SDK's; `env` returns the environment for the run (the active profile's account).
export const createBtw = ({ query, env = () => process.env, idleMs = BTW_IDLE_MS, log = () => {} }) => {
  const threads = new Map();

  const close = (threadId) => {
    const thread = threads.get(threadId);
    if (!thread) return false;
    threads.delete(threadId);
    clearTimeout(thread.idleTimer);
    thread.listener?.({ type: "error", error: "Se cerró la conversación al margen" });
    thread.listener = null;
    thread.input.close();
    thread.abortController.abort();
    return true;
  };

  const touch = (thread) => {
    clearTimeout(thread.idleTimer);
    thread.idleTimer = setTimeout(() => close(thread.id), idleMs);
    thread.idleTimer.unref?.();
  };

  const open = ({ cwd, sessionId, model, workspaceId }) => {
    if (threads.size >= BTW_MAX_THREADS) {
      // The oldest one goes: a sheet left open somewhere shouldn't block a new question.
      close(threads.keys().next().value);
    }
    const thread = {
      id: randomUUID(),
      workspaceId,
      sessionId,
      forkId: null,
      input: createQueue(),
      abortController: new AbortController(),
      listener: null,
      busy: false,
      asked: 0,
      idleTimer: null,
    };
    threads.set(thread.id, thread);
    touch(thread);
    const options = {
      cwd,
      ...(model ? { model } : {}),
      resume: sessionId,
      // Reads the session as it is now and continues in a copy: the original transcript isn't touched.
      forkSession: true,
      // The copy is never written to ~/.claude/projects, so it can't appear in the list or the history.
      persistSession: false,
      tools: BTW_TOOLS,
      permissionMode: "default",
      canUseTool: async (toolName, input) =>
        BTW_TOOLS.includes(toolName)
          ? { behavior: "allow", updatedInput: input }
          : { behavior: "deny", message: "En una pregunta al margen solo se puede leer." },
      // None of the user's hooks, MCP servers or plugins: just the session's context and the read tools.
      settingSources: [],
      mcpServers: {},
      includePartialMessages: true,
      systemPrompt: { type: "preset", preset: "claude_code", append: BTW_APPEND },
      // Nor the claude.ai connectors (they ride the account): canUseTool would deny them anyway.
      env: { ...env(), LENS_WORKSPACES: "1", LENS_BTW: "1", ENABLE_CLAUDEAI_MCP_SERVERS: "false" },
      abortController: thread.abortController,
    };
    (async () => {
      let answer = "";
      try {
        for await (const message of query({ prompt: thread.input, options })) {
          if (message.type === "system" && message.subtype === "init") thread.forkId = message.session_id;
          if (message.type === "stream_event" && !message.parent_tool_use_id) {
            const event = message.event;
            if (event?.type === "content_block_delta" && event.delta?.type === "text_delta") {
              answer += event.delta.text;
              thread.listener?.({ type: "delta", text: event.delta.text });
            } else if (event?.type === "content_block_start" && event.content_block?.type === "tool_use") {
              thread.listener?.({ type: "tool", name: event.content_block.name });
            } else if (event?.type === "message_start" && answer && !answer.endsWith("\n")) {
              // A new assistant message after a tool: keep the paragraphs apart.
              answer += "\n\n";
              thread.listener?.({ type: "delta", text: "\n\n" });
            }
          }
          if (message.type === "result") {
            const text = (message.result ?? "").trim() || answer.trim();
            thread.listener?.({ type: "done", text, isError: message.is_error === true, costUsd: message.total_cost_usd ?? null });
            thread.listener = null;
            thread.busy = false;
            answer = "";
            touch(thread);
          }
        }
      } catch (error) {
        if (!thread.abortController.signal.aborted) {
          log("warn", `btw ${thread.id}: ${error?.message ?? error}`);
          thread.listener?.({ type: "error", error: String(error?.message ?? error) });
        }
      } finally {
        thread.listener = null;
        thread.busy = false;
        if (threads.get(thread.id) === thread) {
          threads.delete(thread.id);
          clearTimeout(thread.idleTimer);
        }
      }
    })();
    return thread;
  };

  // Asks one question. `onEvent` gets {type:"start"|"delta"|"tool"|"done"|"error"} until "done" or "error".
  const ask = ({ threadId, cwd, sessionId, model, workspaceId, text }, onEvent) => {
    let thread = threadId ? threads.get(threadId) : null;
    if (threadId && !thread) return { error: "Esa conversación al margen ya se cerró", status: 410 };
    if (thread && (thread.sessionId !== sessionId || thread.workspaceId !== workspaceId)) return { error: "Esa conversación al margen es de otra sesión", status: 409 };
    if (thread?.busy) return { error: "Todavía estoy respondiendo la pregunta anterior", status: 409 };
    if (!thread) thread = open({ cwd, sessionId, model, workspaceId });
    thread.busy = true;
    thread.listener = onEvent;
    touch(thread);
    onEvent({ type: "start", btwId: thread.id });
    thread.input.push(textMessage(thread.asked === 0 ? firstPrompt(text) : text));
    thread.asked += 1;
    return { thread };
  };

  // The question still answering lets go of its listener (the page closed the stream) but keeps running.
  const detach = (threadId, listener) => {
    const thread = threads.get(threadId);
    if (thread && thread.listener === listener) thread.listener = null;
  };

  const closeAll = () => {
    for (const threadId of [...threads.keys()]) close(threadId);
  };

  return { ask, close, detach, closeAll, threads };
};
