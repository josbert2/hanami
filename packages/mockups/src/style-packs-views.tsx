import { useRef, useState, type FormEvent, type RefObject } from "react";
import { useSkills } from "./api";
import { CloseIcon, PlusIcon } from "./icons";
import { OptionList } from "./select-menu";
import { PaletteCard, PaletteChip, PowerCard, PowerChip } from "./style-pack-ui";
import {
  BUILT_IN_PALETTES,
  BUILT_IN_SUPERPOWERS,
  STATUS_PALETTE_ID,
  savePalettes,
  saveSuperpowers,
  saveWorkspaceStyle,
  slugOf,
  toggleIn,
  usePalettes,
  useSuperpowers,
  useWorkspaceStyles,
  type Palette,
  type Superpower,
  type WorkspaceStyle,
} from "./style-packs";
import type { MenuOption, Workspace } from "./types";
import { WorkspaceIcon } from "./workspace-icon";

const NO_STYLE: WorkspaceStyle = { superpowers: [], palette: null };
const isBuiltIn = (id: string, list: { id: string }[]) => list.some((item) => item.id === id);
// A new pack's id: its name, made unique among the ones already there.
const uniqueId = (name: string, taken: { id: string }[]) => {
  const base = slugOf(name);
  let id = base;
  for (let n = 2; taken.some((item) => item.id === id); n += 1) id = `${base}-${n}`;
  return id;
};

interface ViewProps {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
}

/* ─── Superpowers ─────────────────────────────────────────────────── */

const NewSuperpowerDialog = ({ dialogRef, onCreate }: { dialogRef: RefObject<HTMLDialogElement | null>; onCreate: (power: Omit<Superpower, "id">) => void }) => {
  const skills = useSkills();
  const [name, setName] = useState("");
  const [phrase, setPhrase] = useState("");
  const [color, setColor] = useState("#a37aff");
  const [chosen, setChosen] = useState<string[]>([]);
  const options: MenuOption[] = (skills.data ?? []).map((skill) => ({ id: skill.name, label: skill.name, hint: skill.description }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !chosen.length) return;
    onCreate({ name: name.trim(), phrase: phrase.trim(), color, skills: chosen });
    setName("");
    setPhrase("");
    setChosen([]);
    dialogRef.current?.close();
  };
  return (
    <dialog ref={dialogRef} className="pack-dialog" aria-label="Nuevo superpower" onClick={(event) => event.target === dialogRef.current && dialogRef.current.close()}>
      <form onSubmit={submit}>
        <header>
          <h2>Nuevo superpower</h2>
          <button type="button" className="pack-dialog-close" aria-label="Cerrar" onClick={() => dialogRef.current?.close()}>
            <CloseIcon />
          </button>
        </header>
        <label className="pack-field">
          <span>Nombre</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Editorial" required />
        </label>
        <label className="pack-field">
          <span>Para qué sirve, en una línea</span>
          <input value={phrase} onChange={(event) => setPhrase(event.target.value)} placeholder="Tipografía grande y mucho aire, como una revista." />
        </label>
        <label className="pack-field pack-field-row">
          <span>Color</span>
          <input type="color" value={color} onChange={(event) => setColor(event.target.value)} />
        </label>
        <div className="pack-field">
          <span>Skills {chosen.length ? `(${chosen.length})` : ""}</span>
          <div className="pack-skill-list">
            <OptionList label="Skills instaladas" options={options} isSelected={(id) => chosen.includes(id)} onPick={(id) => setChosen((list) => toggleIn(list, id))} isMultiple hasSearch searchPlaceholder="Buscar skill" emptyText="Ninguna skill coincide." isLoading={!skills.data && !skills.error} error={skills.error ? "No se pudieron leer las skills." : null} />
          </div>
        </div>
        <footer>
          <button type="button" className="btn ghost" onClick={() => dialogRef.current?.close()}>
            Cancelar
          </button>
          <button type="submit" className="btn primary" disabled={!name.trim() || !chosen.length}>
            Crear
          </button>
        </footer>
      </form>
    </dialog>
  );
};

export const SuperpowersView = ({ workspaces, activeWorkspaceId }: ViewProps) => {
  const powers = useSuperpowers();
  const styles = useWorkspaceStyles();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const active = workspaces.find((workspace) => workspace.id === activeWorkspaceId);
  const styleOf = (id: string) => styles[id] ?? NO_STYLE;
  const toggle = (workspaceId: string, powerId: string) => saveWorkspaceStyle(styles, workspaceId, { ...styleOf(workspaceId), superpowers: toggleIn(styleOf(workspaceId).superpowers, powerId) });
  const usedIn = (powerId: string) => workspaces.filter((workspace) => styleOf(workspace.id).superpowers.includes(powerId)).map((workspace) => workspace.name);

  return (
    <div className="pack-page">
      <header className="pack-head">
        <div>
          <h2>Superpowers</h2>
          <p>Packs de skills de estilo. Cada proyecto elige los suyos y se cargan solos cuando pides un mockup o un cambio; igual puedes sumar o quitar uno en cada pedido.</p>
        </div>
        <button type="button" className="btn pack-new" onClick={() => dialogRef.current?.showModal()}>
          <PlusIcon />
          Nuevo superpower
        </button>
      </header>
      <div className="pack-grid">
        {powers.map((power) => {
          const isOn = Boolean(active && styleOf(active.id).superpowers.includes(power.id));
          return (
            <PowerCard
              key={power.id}
              power={power}
              usedIn={usedIn(power.id)}
              action={
                <>
                  {active ? (
                    <button type="button" className="home-chip" aria-pressed={isOn} onClick={() => toggle(active.id, power.id)}>
                      {isOn ? `En ${active.name}` : `Usar en ${active.name}`}
                    </button>
                  ) : null}
                  {!isBuiltIn(power.id, BUILT_IN_SUPERPOWERS) ? (
                    <button type="button" className="home-link" onClick={() => saveSuperpowers(powers.filter((item) => item.id !== power.id))}>
                      Borrar
                    </button>
                  ) : null}
                </>
              }
            />
          );
        })}
      </div>
      <section className="pack-projects" aria-label="Por proyecto">
        <h3>Por proyecto</h3>
        {workspaces.map((workspace) => {
          const mine = powers.filter((power) => styleOf(workspace.id).superpowers.includes(power.id));
          return (
            <div key={workspace.id} className="pack-project">
              <WorkspaceIcon workspaceId={workspace.id} size="small" />
              <b>{workspace.name}</b>
              <span className="pack-project-chips">
                {mine.length ? mine.map((power) => <PowerChip key={power.id} power={power} onRemove={() => toggle(workspace.id, power.id)} />) : <span className="pack-none">Sin superpowers: usa solo tus reglas de diseño</span>}
              </span>
            </div>
          );
        })}
      </section>
      <NewSuperpowerDialog dialogRef={dialogRef} onCreate={(power) => saveSuperpowers([...powers, { ...power, id: uniqueId(power.name, powers) }])} />
    </div>
  );
};

/* ─── Paletas ─────────────────────────────────────────────────────── */

const NewPaletteDialog = ({ dialogRef, onCreate }: { dialogRef: RefObject<HTMLDialogElement | null>; onCreate: (palette: Omit<Palette, "id">) => void }) => {
  const base = BUILT_IN_PALETTES.find((palette) => palette.id === "lens-claro")!;
  const [name, setName] = useState("");
  const [isDark, setIsDark] = useState(false);
  const [tokens, setTokens] = useState(base.tokens);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onCreate({ name: name.trim(), source: "Tuya", isDark, tokens });
    setName("");
    setTokens(base.tokens);
    dialogRef.current?.close();
  };
  return (
    <dialog ref={dialogRef} className="pack-dialog" aria-label="Nueva paleta" onClick={(event) => event.target === dialogRef.current && dialogRef.current.close()}>
      <form onSubmit={submit}>
        <header>
          <h2>Nueva paleta</h2>
          <button type="button" className="pack-dialog-close" aria-label="Cerrar" onClick={() => dialogRef.current?.close()}>
            <CloseIcon />
          </button>
        </header>
        <label className="pack-field">
          <span>Nombre</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Bosque" required />
        </label>
        <label className="pack-field pack-field-row">
          <input type="checkbox" checked={isDark} onChange={(event) => setIsDark(event.target.checked)} />
          <span>Es oscura</span>
        </label>
        <div className="pack-tokens">
          {tokens.map((token, index) => (
            <label key={token.name} className="pack-token">
              <input type="color" value={token.value} onChange={(event) => setTokens((list) => list.map((item, at) => (at === index ? { ...item, value: event.target.value } : item)))} />
              <span>{token.name}</span>
              <code>{token.value}</code>
            </label>
          ))}
        </div>
        <PaletteCard palette={{ id: "nueva", name: name.trim() || "Nueva paleta", source: "Tuya", isDark, tokens }} usedIn={[]} />
        <footer>
          <button type="button" className="btn ghost" onClick={() => dialogRef.current?.close()}>
            Cancelar
          </button>
          <button type="submit" className="btn primary" disabled={!name.trim()}>
            Crear
          </button>
        </footer>
      </form>
    </dialog>
  );
};

export const PalettesView = ({ workspaces, activeWorkspaceId }: ViewProps) => {
  const palettes = usePalettes();
  const styles = useWorkspaceStyles();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const active = workspaces.find((workspace) => workspace.id === activeWorkspaceId);
  const styleOf = (id: string) => styles[id] ?? NO_STYLE;
  const pick = (workspaceId: string, paletteId: string | null) => saveWorkspaceStyle(styles, workspaceId, { ...styleOf(workspaceId), palette: paletteId });
  const usedIn = (paletteId: string) => (paletteId === STATUS_PALETTE_ID ? workspaces : workspaces.filter((workspace) => styleOf(workspace.id).palette === paletteId)).map((workspace) => workspace.name);

  return (
    <div className="pack-page">
      <header className="pack-head">
        <div>
          <h2>Paletas</h2>
          <p>Sets de colores con nombre. Cada proyecto tiene la suya y los mockups la usan como variables CSS. Las pastillas de Estados van con cualquiera.</p>
        </div>
        <button type="button" className="btn pack-new" onClick={() => dialogRef.current?.showModal()}>
          <PlusIcon />
          Nueva paleta
        </button>
      </header>
      <div className="pack-grid">
        {palettes.map((palette) => {
          const isOn = Boolean(active && styleOf(active.id).palette === palette.id);
          return (
            <PaletteCard
              key={palette.id}
              palette={palette}
              usedIn={usedIn(palette.id)}
              action={
                <>
                  {palette.id === STATUS_PALETTE_ID ? (
                    <span className="pack-always">Siempre</span>
                  ) : active ? (
                    <button type="button" className="home-chip" aria-pressed={isOn} onClick={() => pick(active.id, isOn ? null : palette.id)}>
                      {isOn ? `En ${active.name}` : `Usar en ${active.name}`}
                    </button>
                  ) : null}
                  {!isBuiltIn(palette.id, BUILT_IN_PALETTES) ? (
                    <button type="button" className="home-link" onClick={() => savePalettes(palettes.filter((item) => item.id !== palette.id))}>
                      Borrar
                    </button>
                  ) : null}
                </>
              }
            />
          );
        })}
      </div>
      <section className="pack-projects" aria-label="Por proyecto">
        <h3>Por proyecto</h3>
        {workspaces.map((workspace) => {
          const mine = palettes.find((palette) => palette.id === styleOf(workspace.id).palette);
          return (
            <div key={workspace.id} className="pack-project">
              <WorkspaceIcon workspaceId={workspace.id} size="small" />
              <b>{workspace.name}</b>
              <span className="pack-project-chips">
                {mine ? (
                  <>
                    <PaletteChip palette={mine} />
                    <button type="button" className="home-link" onClick={() => pick(workspace.id, null)}>
                      Quitar
                    </button>
                  </>
                ) : (
                  <span className="pack-none">Sin paleta: usa los colores de su código</span>
                )}
              </span>
            </div>
          );
        })}
      </section>
      <NewPaletteDialog dialogRef={dialogRef} onCreate={(palette) => savePalettes([...palettes, { ...palette, id: uniqueId(palette.name, palettes) }])} />
    </div>
  );
};
