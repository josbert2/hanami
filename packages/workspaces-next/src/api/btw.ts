// "/btw" side questions (server: btw.mjs). One POST per question, answered as a stream of SSE events.
export type BtwEvent =
  | { type: "start"; btwId: string }
  | { type: "delta"; text: string }
  | { type: "tool"; name: string }
  | { type: "done"; text: string; isError?: boolean }
  | { type: "error"; error: string };

interface AskBtwOptions {
  workspaceId: string;
  sessionId: string;
  text: string;
  btwId?: string | null;
  model?: string;
  signal?: AbortSignal;
  onEvent: (event: BtwEvent) => void;
}

export const askBtw = async ({ workspaceId, sessionId, text, btwId, model, signal, onEvent }: AskBtwOptions) => {
  const response = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/sessions/${encodeURIComponent(sessionId)}/btw`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, btwId: btwId ?? undefined, model }),
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error ?? (response.status === 404 ? "El servidor todavía no tiene /btw (hay que reiniciarlo)" : `Error ${response.status}`));
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let isFinished = false;
  while (!isFinished) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let boundary = buffer.indexOf("\n\n");
    while (boundary >= 0) {
      const chunk = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf("\n\n");
      if (chunk.startsWith("event:")) continue;
      const data = chunk.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
      if (!data) continue;
      const event = JSON.parse(data) as BtwEvent;
      onEvent(event);
      if (event.type === "done" || event.type === "error") isFinished = true;
    }
  }
  if (!isFinished) throw new Error("Se cortó la respuesta");
};

export const closeBtw = (btwId: string) => fetch(`/api/btw/${encodeURIComponent(btwId)}`, { method: "DELETE", keepalive: true }).catch(() => undefined);
