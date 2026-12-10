import { useQuery } from "@tanstack/react-query";
import { DAY_MS, NALA_MESSAGES_SHOWN, NALA_SINCE_URL, NALA_TIMELINE_CHIPS, NALA_TIMELINE_LEVELS_PX, WEEK_MS } from "@/constants";
import type { NalaDiaryEntry, NalaNeed } from "@/components/nala/nala-types";
import { timeLabel } from "@/components/views/notes/utils/day-label";
import { NalaPortrait } from "./nala-portrait";
import { useNalaDiary } from "./use-nala-diary";
import { useNalaLive } from "./use-nala-live";
import "@/styles/nala-view.css";

const SHOWN_NEEDS: Record<string, { label: string; low: string }> = {
  comida: { label: "Comida", low: "Con hambre" },
  agua: { label: "Agua", low: "Con sed" },
  descanso: { label: "Sueño", low: "Cansada" },
};
const STATE_LABELS: Record<string, string> = { sleep: "durmiendo" };
const ASKING_LABELS: Record<string, string> = { comida: "Te está pidiendo comida", agua: "Te está pidiendo agua" };
const ENTRY_TONES: Record<string, string> = { caricia: "success", purr: "success", enojada: "danger", eat: "info", drink: "info", tomaRegalo: "warning" };
const HOUR_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const DAY_HOURS = 24;

const needNote = (need: NalaNeed, low: string) => (need.value > 0.6 ? "Bien" : need.value > 0.3 ? "Un poco" : low);
const startOfToday = () => new Date().setHours(0, 0, 0, 0);
const dayPercent = (at: number) => ((at - startOfToday()) / DAY_MS) * 100;

const fetchSince = async (): Promise<string | null> => {
  const response = await fetch(NALA_SINCE_URL);
  if (!response.ok) return null;
  const body: { desde?: string | null } = await response.json();
  return body.desde ?? null;
};

const NalaNeeds = ({ needs }: { needs: NalaNeed[] }) => (
  <div className="nala-meters">
    {needs
      .filter((need) => SHOWN_NEEDS[need.id])
      .map((need) => (
        <div key={need.id} className="nala-meter">
          <span className="nala-meter-name">{SHOWN_NEEDS[need.id]?.label}</span>
          <div className="nala-bar">
            <i style={{ width: `${Math.round(need.value * 100)}%` }} />
          </div>
          <span className="nala-meter-note">{needNote(need, SHOWN_NEEDS[need.id]?.low ?? "")}</span>
        </div>
      ))}
  </div>
);

const NalaDay = ({ moments }: { moments: NalaDiaryEntry[] }) => {
  const chipped = moments.slice(-NALA_TIMELINE_CHIPS);
  const dotted = moments.slice(0, -NALA_TIMELINE_CHIPS);
  const today = new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section className="nala-card nala-day">
      <h3>
        Hoy, {today}
        <small>{moments.length === 1 ? "1 momento" : `${moments.length} momentos`}</small>
      </h3>
      <div className="nala-axis">
        {dotted.map((entry) => (
          <span key={`${entry.at}-${entry.tipo}`} className="nala-axis-dot" data-tone={ENTRY_TONES[entry.tipo] ?? "muted"} style={{ left: `${dayPercent(entry.at)}%` }} title={`${entry.texto} · ${timeLabel(entry.at)}`} />
        ))}
        {chipped.map((entry, index) => (
          <div key={`${entry.at}-${entry.tipo}`} className="nala-mark" style={{ left: `${dayPercent(entry.at)}%` }}>
            <span className="nala-chip">
              <i data-tone={ENTRY_TONES[entry.tipo] ?? "muted"} />
              {entry.texto} <span>{timeLabel(entry.at)}</span>
            </span>
            <span className="nala-stem" style={{ height: NALA_TIMELINE_LEVELS_PX[index % NALA_TIMELINE_LEVELS_PX.length] }} />
          </div>
        ))}
        <span className="nala-now" style={{ left: `${dayPercent(Date.now())}%` }} />
        {moments.length === 0 ? <p className="nala-day-empty">Todavía no pasó nada hoy. Lo que haga en el rincón va quedando acá.</p> : null}
      </div>
      <div className="nala-hours">
        {HOUR_TICKS.map((hour) => (
          <span key={hour}>{String(hour % DAY_HOURS).padStart(2, "0")}</span>
        ))}
      </div>
    </section>
  );
};

export const NalaView = () => {
  const snapshot = useNalaLive();
  const { diary, totals } = useNalaDiary();
  const since = useQuery({ queryKey: ["nala-since"], queryFn: fetchSince, staleTime: Infinity });
  const todayStart = startOfToday();
  const today = diary.filter((entry) => entry.at >= todayStart);
  const moments = today.filter((entry) => entry.tipo !== "mensaje");
  const messages = today.filter((entry) => entry.tipo === "mensaje").slice(-NALA_MESSAGES_SHOWN).reverse();
  const weekPets = diary.filter((entry) => entry.tipo === "caricia" && Date.now() - entry.at < WEEK_MS).length;
  const daysTogether = since.data ? Math.max(0, Math.round((todayStart - new Date(`${since.data}T00:00:00`).getTime()) / DAY_MS)) : null;
  const doing = snapshot ? (snapshot.label ?? STATE_LABELS[snapshot.state] ?? "tranqui") : null;

  return (
    <section className="nala-view" aria-label="Nala">
      <header className="nala-head">
        <NalaPortrait anim={snapshot?.anim ?? "sit"} />
        <div>
          <h2>Nala</h2>
          <p>{snapshot ? (snapshot.asking ? ASKING_LABELS[snapshot.asking] : `Ahora: ${doing}`) : "Está escondida. La traes de vuelta con la patita de abajo a la izquierda."}</p>
        </div>
        {snapshot ? <NalaNeeds needs={snapshot.needs} /> : null}
      </header>
      <NalaDay moments={moments} />
      <div className="nala-columns">
        <section className="nala-card">
          <h3>Lo que te dijo</h3>
          {messages.length ? (
            <div className="nala-bubbles">
              {messages.map((entry) => (
                <div key={`${entry.at}-${entry.tipo}`} className="nala-bubble">
                  {entry.texto}
                  <small>{timeLabel(entry.at)}</small>
                </div>
              ))}
            </div>
          ) : (
            <div className="nala-bubbles is-empty">
              <div className="nala-bubble">Hoy todavía no te dijo nada.</div>
            </div>
          )}
        </section>
        <section className="nala-card">
          <h3>Juntos</h3>
          <div className="nala-stats">
            <div>
              <b>{daysTogether ?? "—"}</b>
              <span>días juntos</span>
              <small>{since.data ? `desde el ${new Date(`${since.data}T00:00:00`).toLocaleDateString("es", { day: "numeric", month: "long" })}` : "la app de escritorio guarda el primer día"}</small>
            </div>
            <div>
              <b>{weekPets}</b>
              <span>caricias esta semana</span>
            </div>
            <div>
              <b>{totals.tomaRegalo ?? 0}</b>
              <span>regalos</span>
            </div>
            <div>
              <b>{(totals.mensaje ?? 0).toLocaleString("es")}</b>
              <span>mensajes</span>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
};
