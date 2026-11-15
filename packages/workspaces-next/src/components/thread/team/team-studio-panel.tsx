import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";
import { gatherCatalogQuery } from "@/components/views/office/office-queries";
import { STUDIO_TEMPLATES } from "./team-studio-templates";
import { swatchStyle, isLargePiece, useStudioPlan, FLOOR_STYLES, isPlaceable, mixedForBrowsing, type StudioLayer, WALL_STYLES, type StudioTemplate, studioLayerOf, studioUrl, useStudioItems, useTeamStudioStore } from "./team-studio";

const SHOWN_LIMIT = 90;
const LARGE_CATEGORY = "__large";
const TEMPLATE_PREVIEW_PX = 112;
const CATEGORY_SCROLL_PX = 160;
const CATEGORIES: readonly (readonly [string, string])[] = [
  ["", "Todo"],
  ["desk|monitor|whiteboard|cubicle|printer", "Oficina"],
  ["couch|sofa|armchair|chair|bench|stool", "Asientos"],
  ["table", "Mesas"],
  ["plant|tree|bush|flower|fern|cactus", "Plantas"],
  ["kitty|puppy|pet_", "Mascotas"],
  ["rug|carpet", "Alfombras"],
  ["lamp|light|lantern", "Luces"],
  ["shelf|bookcase|book", "Libreros"],
  ["fridge|coffee|kitchen|sink|counter|microwave|cooler|oven", "Cocina"],
  ["arcade|piano|jukebox|tv|game|pool|pong", "Juegos"],
  ["painting|poster|frame|clock|statue|vase", "Decoración"],
  [LARGE_CATEGORY, "Grandes"],
];

const TemplatePreview = ({ template }: { template: StudioTemplate }) => {
  const width = Math.max(...template.parts.map((part) => part.left + part.width));
  const height = Math.max(...template.parts.map((part) => part.top + part.height));
  const scale = Math.min(TEMPLATE_PREVIEW_PX / width, TEMPLATE_PREVIEW_PX / height);
  return (
    <span className="tst-preview" style={{ width: width * scale, height: height * scale }}>
      {template.parts.map((part, index) => (
        <img
          key={index}
          src={studioUrl(part.file)}
          alt=""
          style={{ left: part.left * scale, top: part.top * scale, width: part.width * scale, height: part.height * scale, zIndex: studioLayerOf(part) * 1000 + part.top + part.height }}
        />
      ))}
    </span>
  );
};

// Estudio, like Gather's: search the Gather objects or drop a ready-made area, then click the map to place it.
export const TeamStudioPanel = ({ studioKey, onOpenTemplates }: { studioKey: string; onOpenTemplates: () => void }) => {
  const catalog = useQuery(gatherCatalogQuery);
  const items = useStudioItems(studioKey);
  const pick = useTeamStudioStore((state) => state.pick);
  const selection = useTeamStudioStore((state) => state.selection);
  const tool = useTeamStudioStore((state) => state.tool);
  const styles = useTeamStudioStore((state) => state.styles);
  const { choose, close, pickTool, setStyle } = useTeamStudioStore.getState();
  const plan = useStudioPlan(studioKey);
  const seatAgent = useTeamStudioStore((state) => state.seatAgent);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const deferredQuery = useDeferredValue(query);
  const categoriesRef = useRef<HTMLDivElement>(null);

  const words = deferredQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const isLarge = category === LARGE_CATEGORY;
  const categoryPattern = category && !isLarge ? new RegExp(category, "i") : null;
  const placeable = (catalog.data ?? []).filter(isLarge ? isLargePiece : isPlaceable);
  const found = (words.length || category ? placeable : mixedForBrowsing(placeable)).filter((entry) => (!categoryPattern || categoryPattern.test(entry.name)) && words.every((word) => entry.name.toLowerCase().includes(word)));
  const shown = found.slice(0, SHOWN_LIMIT);
  const showsTemplates = !words.length && !category;
  const hint = selection
    ? selection.kind === "object"
      ? "Arrástralo para moverlo · Supr para quitarlo"
      : "Cambia el estilo en la barra sobre el mapa · Supr para quitarlo"
    : tool
      ? tool === "erase"
        ? "Haz clic o arrastra sobre la grilla para borrar · Esc para soltar"
        : "Haz clic o arrastra sobre la grilla para pintar · Esc para soltar"
      : pick
      ? "Haz clic en el mapa para ponerlo · Esc para soltarlo"
      : "Elige una sala o un objeto y haz clic en el mapa.";

  return (
    <div className="toa-panel tst">
      <div className="toa-head">
        <b className="toa-title">Estudio</b>
        <button type="button" className="toa-icon" aria-label="Cerrar el estudio" onClick={close}>
          <svg fill="none" viewBox="0 0 14 14" aria-hidden="true">
            {CLOSE_X_PATHS}
          </svg>
        </button>
      </div>
      <button type="button" className="tst-plan" onClick={onOpenTemplates}>
        <span>
          <b>Plano de la oficina</b>
          <span>Usa una de las 61 plantillas de Gather</span>
        </span>
        <span className="tst-plan-cta">Cambiar</span>
      </button>
      <div className="toa-section">Construir</div>
      <div className="tst-tools">
        {(["floor", "wall"] as const).map((layer: StudioLayer) => {
          const current = (layer === "floor" ? FLOOR_STYLES : WALL_STYLES).find((style) => style.id === styles[layer]);
          return (
            <button key={layer} type="button" className="tst-tool" aria-pressed={tool === layer} onClick={() => pickTool(tool === layer ? null : layer)}>
              <i className="tst-swatch" style={swatchStyle(current)} />
              {layer === "floor" ? "Piso" : "Muro"}
            </button>
          );
        })}
        <button type="button" className="tst-tool" aria-pressed={tool === "erase"} onClick={() => pickTool(tool === "erase" ? null : "erase")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 20h12M5.5 13.5l7-7a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 18H8z" />
          </svg>
          Borrar
        </button>
      </div>
      <div className="toa-section">Interacción</div>
      <div className="tst-tools is-two">
        <button type="button" className="tst-tool" aria-pressed={tool === "zone"} onClick={() => pickTool(tool === "zone" ? null : "zone")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 4h6M14 4h6v6M20 14v6h-6M10 20H4v-6M4 10V4" />
          </svg>
          Zonas
        </button>
        <button type="button" className="tst-tool" aria-pressed={tool === "seat"} onClick={() => pickTool(tool === "seat" ? null : "seat")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 4h10v8H7zM5 12h14M8 12v8M16 12v8" />
          </svg>
          Puestos
        </button>
      </div>
      <div className="tst-tools is-two">
        <button type="button" className="tst-tool" aria-pressed={tool === "block"} onClick={() => pickTool(tool === "block" ? null : "block")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5l14 14M19 5 5 19M4 4h16v16H4z" />
          </svg>
          Bloquear paso
        </button>
        <button type="button" className="tst-tool" aria-pressed={tool === "open"} onClick={() => pickTool(tool === "open" ? null : "open")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 4h16v16H4zM8 12l3 3 5-6" />
          </svg>
          Abrir paso
        </button>
      </div>
      {tool === "block" || tool === "open" ? (
        <span className="toa-muted">
          {tool === "block" ? "Pinta paredes invisibles donde la plantilla deja pasar y no debería." : "Pinta donde la plantilla bloquea y debería dejar pasar (alfombras, pisos con dibujo)."} Borrar las quita. Solo se ven con el Estudio abierto.
        </span>
      ) : null}
      {tool === "zone" ? <span className="toa-muted">Arrastra sobre el mapa para marcar una sala. Después elige qué es en la barra: reunión, foco, biblioteca, cocina u oficina. {plan.zones.length ? `Llevas ${plan.zones.length}.` : ""}</span> : null}
      {tool === "seat" ? (
        <div className="tst-seats">
          <span className="toa-muted">Haz clic donde trabaja cada agente (en su silla). Ahí se sienta mientras trabaja, y al sentarte tú se abre su chat.</span>
          <span className="tst-seat-pick" role="radiogroup" aria-label="Agente">
            {[1, 2, 3, 4].map((agent) => (
              <button key={agent} type="button" role="radio" aria-checked={seatAgent === agent} className="tst-chip" onClick={() => useTeamStudioStore.getState().setSeatAgent(agent)}>
                Agente {agent}
                {plan.seats[agent] ? " ✓" : ""}
              </button>
            ))}
          </span>
          {Object.keys(plan.seats).length ? (
            <button type="button" className="tst-remove" onClick={() => useTeamStudioStore.getState().clearSeats(studioKey)}>
              Quitar los puestos
            </button>
          ) : null}
        </div>
      ) : null}
      {tool === "floor" || tool === "wall" ? (
        <div className="tst-styles" role="radiogroup" aria-label={tool === "floor" ? "Estilo de piso" : "Estilo de muro"}>
          {(tool === "floor" ? FLOOR_STYLES : WALL_STYLES).map((style) => (
            <button key={style.id} type="button" role="radio" aria-checked={styles[tool] === style.id} className="tst-style" title={style.name} onClick={() => setStyle(tool, style.id)}>
              <i className="tst-swatch" style={swatchStyle(style)} />
              <span>{style.name}</span>
            </button>
          ))}
        </div>
      ) : null}
      <input className="toa-search" value={query} placeholder="Buscar objetos" onChange={(event) => setQuery(event.target.value)} />
      <div className="tst-categories">
        <button type="button" className="tst-scroll" aria-label="Desplazar a la izquierda" onClick={() => categoriesRef.current?.scrollBy({ left: -CATEGORY_SCROLL_PX, behavior: "smooth" })}>
          ‹
        </button>
        <div className="tst-chips" ref={categoriesRef}>
          {CATEGORIES.map(([value, label]) => (
            <button key={label} type="button" className="tst-chip" aria-pressed={value === category} onClick={() => setCategory(value)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="tst-scroll" aria-label="Desplazar a la derecha" onClick={() => categoriesRef.current?.scrollBy({ left: CATEGORY_SCROLL_PX, behavior: "smooth" })}>
          ›
        </button>
      </div>
      <span className="toa-muted">{hint}</span>
      {showsTemplates ? (
        <>
          <div className="toa-section">Salas</div>
          <div className="tst-templates">
            {STUDIO_TEMPLATES.map((template) => {
              const isOn = pick?.kind === "template" && pick.template.id === template.id;
              return (
                <button key={template.id} type="button" className={`tst-template${isOn ? " is-on" : ""}`} aria-pressed={isOn} onClick={() => choose(isOn ? null : { kind: "template", template })}>
                  <span className="tst-template-art">
                    <TemplatePreview template={template} />
                  </span>
                  <span>{template.name}</span>
                </button>
              );
            })}
          </div>
          <div className="toa-section">Objetos</div>
        </>
      ) : null}
      <div className="tst-grid">
        {catalog.isPending ? <span className="toa-muted">Cargando objetos…</span> : null}
        {!catalog.isPending && !shown.length ? <span className="toa-muted">Nada con ese nombre. Prueba en inglés: «plant», «couch», «lamp».</span> : null}
        {shown.map((entry) => {
          const isOn = pick?.kind === "object" && pick.entry.file === entry.file;
          return (
            <button key={entry.file} type="button" className={`tst-object${isOn ? " is-on" : ""}`} title={entry.name} aria-pressed={isOn} onClick={() => choose(isOn ? null : { kind: "object", entry })}>
              <img src={studioUrl(entry.file)} alt="" loading="lazy" />
            </button>
          );
        })}
      </div>
      {found.length > shown.length ? <span className="toa-muted">Mostrando {shown.length} de {found.length}. Afina la búsqueda para ver más.</span> : null}
      <div className="tst-foot">
        Objetos puestos: <b>{items.length}</b>
      </div>
    </div>
  );
};
