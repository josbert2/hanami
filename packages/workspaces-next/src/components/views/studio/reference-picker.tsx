import { useState } from "react";
import { apiRequest } from "@/api/client";
import type { StudioReference } from "./studio-types";

const REFERENCES_MAX = 6;

interface FoundReference {
  id: number | string;
  app: string;
  title: string;
  thumbUrl: string;
}

// Screens from the user's Mobbin library, pinned to the estudio as inspiration (Claude opens them with get_screen).
export const ReferencePicker = ({ value, onChange }: { value: StudioReference[]; onChange: (references: StudioReference[]) => void }) => {
  const [text, setText] = useState("");
  const [found, setFound] = useState<FoundReference[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const search = async () => {
    if (!text.trim()) return;
    setStatus("loading");
    try {
      const result = await apiRequest<{ references: FoundReference[] }>(`/references?q=${encodeURIComponent(text.trim())}`);
      setFound(result.references);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  };
  const isPinned = (id: string) => value.some((reference) => reference.id === id);
  const toggle = (reference: FoundReference) => {
    const id = String(reference.id);
    if (isPinned(id)) return onChange(value.filter((candidate) => candidate.id !== id));
    if (value.length >= REFERENCES_MAX) return;
    onChange([...value, { id, app: reference.app, title: reference.title, thumbUrl: reference.thumbUrl }]);
  };
  return (
    <div className="sx-references">
      <form
        className="sx-row"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <input className="sx-input" placeholder="Buscar en Mobbin (checkout, onboarding…)" value={text} onChange={(event) => setText(event.target.value)} />
        <button type="submit" className="sx-button is-quiet" disabled={status === "loading"}>
          Buscar
        </button>
      </form>
      {status === "error" && <p className="sx-hint">La biblioteca de Mobbin no responde.</p>}
      {value.length > 0 && (
        <div className="sx-ref-grid is-pinned">
          {value.map((reference) => (
            <button key={reference.id} type="button" className="sx-ref is-on" title={`${reference.app} · ${reference.title} (quitar)`} onClick={() => onChange(value.filter((candidate) => candidate.id !== reference.id))}>
              {reference.thumbUrl ? <img src={reference.thumbUrl} alt="" loading="lazy" /> : <span>{reference.app}</span>}
            </button>
          ))}
        </div>
      )}
      {found.length > 0 && (
        <div className="sx-ref-grid">
          {found.map((reference) => (
            <button key={reference.id} type="button" className={`sx-ref${isPinned(String(reference.id)) ? " is-on" : ""}`} title={`${reference.app} · ${reference.title}`} onClick={() => toggle(reference)}>
              {reference.thumbUrl ? <img src={reference.thumbUrl} alt="" loading="lazy" /> : <span>{reference.app}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
