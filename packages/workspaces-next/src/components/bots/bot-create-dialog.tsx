import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ClipboardEvent, type DragEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { FolderIcon, TickIcon } from "./bot-icons";
import type { BotDraft } from "./bot-templates";
import { mascotSrc } from "./bots-query";
import { WinkfoldFace } from "./winkfold/winkfold-face";
import { formatWinkfoldMascot, isWinkfoldMascot, WINKFOLD_DEFAULTS } from "./winkfold/winkfold-mascot";
import "@/styles/bot-create.css";

// Modal «Nuevo bot» (como el de Orca): mascota en carrusel con color de fondo, o una imagen propia (subir, arrastrar o
// pegar), nombre, descripción y con qué agente corre. Crea la carpeta del bot en ~/bots y lo suma a la fila de la barra.
// Iconos: Iconsax outline-rounded.

const PIXEL_MASCOTS = ["A1", "B1", "D1", "E1", "F1", "G1", "H1", "H2", "I1", "J1", "K2", "L2", "M1", "N1", "O1", "P3", "Q1", "R3", "S2", "T1"];
// Stickers de trazo-stickers (MIT, trazo.akoder.xyz): dibujos a crayón, servidos como SVG. Van en su propia pestaña.
const TRAZO_MASCOTS = ["trazo-baby-squid", "trazo-blue-minnow", "trazo-bowtie-cat", "trazo-cheering-cat", "trazo-conch-shell", "trazo-daisy-cat", "trazo-dolphin", "trazo-double-hearts", "trazo-earth", "trazo-flapjack-octopus", "trazo-flower-cat", "trazo-flower-red", "trazo-flower-yellow", "trazo-heart-burst", "trazo-heart-cat", "trazo-heart-hug", "trazo-hugging-cats", "trazo-lightning-bolt", "trazo-little-green-alien", "trazo-pearl-clam", "trazo-pink-dino", "trazo-pink-jellyfish", "trazo-puffy-cloud", "trazo-red-crab", "trazo-red-octopus", "trazo-scallop-shell", "trazo-sea-turtle", "trazo-seahorse", "trazo-shrimp", "trazo-solid-star", "trazo-sparkle-four", "trazo-stacked-cats", "trazo-star-outline", "trazo-starfish", "trazo-striped-fish", "trazo-sun-burst"];
const MASCOT_SETS = { mascotas: PIXEL_MASCOTS, trazo: TRAZO_MASCOTS } as const;
// Winkfold (MIT, winkfold.akoder.xyz): 118 avatares animados; se eligen en su propio selector, no en el carrusel.
type MascotSet = keyof typeof MASCOT_SETS | "winkfold";
const WinkfoldPicker = lazy(() => import("./winkfold/winkfold-picker").then((module) => ({ default: module.WinkfoldPicker })));
export const BOT_MASCOTS = [...PIXEL_MASCOTS, ...TRAZO_MASCOTS];
export const BOT_COLORS = ["#7dd3fc", "#f5f5f4", "#c4b5fd", "#f9a8d4", "#fdba74", "#a78bfa", "#fde047", "#86efac", "#5eead4", "#94a3b8", "#262626"];

// Workspaces corre los chats con Claude Code, así que «Cambiar» elige el modelo con el que corre el bot.
const BOT_MODELS = [
  { id: "claude-opus-5-5", label: "Opus 5.5" },
  { id: "claude-sonnet-5-5", label: "Sonnet 5.5" },
  { id: "claude-haiku-4-5", label: "Haiku 4.5" },
];

const colorOf = (index: number) => BOT_COLORS[index % (BOT_COLORS.length - 1)];
const wrap = (index: number, length: number) => (index + length) % length;

const readImage = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z" /><path d="M9.17011 15.5794C8.98011 15.5794 8.79011 15.5094 8.64011 15.3594C8.35011 15.0694 8.35011 14.5894 8.64011 14.2994L14.3001 8.63938C14.5901 8.34938 15.0701 8.34938 15.3601 8.63938C15.6501 8.92937 15.6501 9.40937 15.3601 9.69937L9.70011 15.3594C9.56011 15.5094 9.36011 15.5794 9.17011 15.5794Z" /><path d="M14.8301 15.5794C14.6401 15.5794 14.4501 15.5094 14.3001 15.3594L8.64011 9.69937C8.35011 9.40937 8.35011 8.92937 8.64011 8.63938C8.93011 8.34938 9.41011 8.34938 9.70011 8.63938L15.3601 14.2994C15.6501 14.5894 15.6501 15.0694 15.3601 15.3594C15.2101 15.5094 15.0201 15.5794 14.8301 15.5794Z" />
  </svg>
);
const MonitorIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M17.56 17.97H6.44C2.46 17.97 1.25 16.76 1.25 12.78V6.44C1.25 2.46 2.46 1.25 6.44 1.25H17.55C21.53 1.25 22.74 2.46 22.74 6.44V12.77C22.75 16.76 21.54 17.97 17.56 17.97ZM6.44 2.75C3.3 2.75 2.75 3.3 2.75 6.44V12.77C2.75 15.91 3.3 16.46 6.44 16.46H17.55C20.69 16.46 21.24 15.91 21.24 12.77V6.44C21.24 3.3 20.69 2.75 17.55 2.75H6.44Z" /><path d="M12 22.7507C11.59 22.7507 11.25 22.4107 11.25 22.0007V17.2207C11.25 16.8107 11.59 16.4707 12 16.4707C12.41 16.4707 12.75 16.8107 12.75 17.2207V22.0007C12.75 22.4107 12.41 22.7507 12 22.7507Z" /><path d="M22 13.75H2C1.59 13.75 1.25 13.41 1.25 13C1.25 12.59 1.59 12.25 2 12.25H22C22.41 12.25 22.75 12.59 22.75 13C22.75 13.41 22.41 13.75 22 13.75Z" /><path d="M16.5 22.75H7.5C7.09 22.75 6.75 22.41 6.75 22C6.75 21.59 7.09 21.25 7.5 21.25H16.5C16.91 21.25 17.25 21.59 17.25 22C17.25 22.41 16.91 22.75 16.5 22.75Z" />
  </svg>
);
const BoxIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M11.9998 13.3008C11.8698 13.3008 11.7398 13.2709 11.6198 13.2009L2.78985 8.09088C2.42985 7.88088 2.30983 7.42085 2.51983 7.06085C2.72983 6.70085 3.17983 6.58083 3.54983 6.79083L11.9998 11.6808L20.3998 6.82086C20.7598 6.61086 21.2198 6.74088 21.4298 7.09088C21.6398 7.45088 21.5098 7.91085 21.1598 8.12085L12.3899 13.2009C12.2599 13.2609 12.1298 13.3008 11.9998 13.3008Z" /><path d="M12 22.3591C11.59 22.3591 11.25 22.0191 11.25 21.6091V12.5391C11.25 12.1291 11.59 11.7891 12 11.7891C12.41 11.7891 12.75 12.1291 12.75 12.5391V21.6091C12.75 22.0191 12.41 22.3591 12 22.3591Z" /><path d="M12.0001 22.75C11.1201 22.75 10.2501 22.56 9.56012 22.18L4.22012 19.21C2.77012 18.41 1.64014 16.48 1.64014 14.82V9.16998C1.64014 7.50998 2.77012 5.59002 4.22012 4.78002L9.56012 1.82C10.9301 1.06 13.0701 1.06 14.4401 1.82L19.7801 4.78997C21.2301 5.58997 22.3601 7.51999 22.3601 9.17999V14.83C22.3601 16.49 21.2301 18.41 19.7801 19.22L14.4401 22.18C13.7501 22.56 12.8801 22.75 12.0001 22.75ZM12.0001 2.74999C11.3701 2.74999 10.7501 2.88 10.2901 3.13L4.95013 6.09997C3.99013 6.63997 3.14014 8.06999 3.14014 9.17999V14.83C3.14014 15.93 3.99013 17.37 4.95013 17.91L10.2901 20.88C11.2001 21.39 12.8001 21.39 13.7101 20.88L19.0501 17.91C20.0101 17.37 20.8601 15.94 20.8601 14.83V9.17999C20.8601 8.07999 20.0101 6.63997 19.0501 6.09997L13.7101 3.13C13.2501 2.88 12.6301 2.74999 12.0001 2.74999Z" /><path d="M17.0002 13.9905C16.5902 13.9905 16.2502 13.6505 16.2502 13.2405V10.0206L7.13018 4.76055C6.77018 4.55055 6.65016 4.09054 6.86016 3.74054C7.07016 3.38054 7.52018 3.26052 7.88018 3.47052L17.3702 8.95056C17.6002 9.08056 17.7502 9.33052 17.7502 9.60052V13.2606C17.7502 13.6506 17.4102 13.9905 17.0002 13.9905Z" />
  </svg>
);
const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8.9101 20.6695C8.7201 20.6695 8.5301 20.5995 8.3801 20.4495C8.0901 20.1595 8.0901 19.6795 8.3801 19.3895L14.9001 12.8695C15.3801 12.3895 15.3801 11.6095 14.9001 11.1295L8.3801 4.60953C8.0901 4.31953 8.0901 3.83953 8.3801 3.54953C8.6701 3.25953 9.1501 3.25953 9.4401 3.54953L15.9601 10.0695C16.4701 10.5795 16.7601 11.2695 16.7601 11.9995C16.7601 12.7295 16.4801 13.4195 15.9601 13.9295L9.4401 20.4495C9.2901 20.5895 9.1001 20.6695 8.9101 20.6695Z" />
  </svg>
);

export const BotCreateDialog = ({ initial, onClose, onTemplates, onCreated }: { initial?: BotDraft | null; onClose: () => void; onTemplates: () => void; onCreated: (workspaceId: string) => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const initialSet: MascotSet = isWinkfoldMascot(initial?.mascot) ? "winkfold" : initial?.mascot.startsWith("trazo-") ? "trazo" : "mascotas";
  const [mascotSet, setMascotSet] = useState<MascotSet>(initialSet);
  const isWinkfold = mascotSet === "winkfold";
  const mascots: readonly string[] = isWinkfold ? [] : MASCOT_SETS[mascotSet];
  const initialIndex = initial && initialSet !== "winkfold" ? Math.max(0, MASCOT_SETS[initialSet].indexOf(initial.mascot)) : 5;
  const [winkfold, setWinkfold] = useState(() => (initialSet === "winkfold" && initial ? initial.mascot : formatWinkfoldMascot(WINKFOLD_DEFAULTS)));
  const [isPickerOpen, setPickerOpen] = useState(false);
  const [mascotIndex, setMascotIndex] = useState(initialIndex);
  const [color, setColor] = useState(initial?.color ?? BOT_COLORS[5]);
  const [image, setImage] = useState<string | null>(null);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [modelIndex, setModelIndex] = useState(0);
  // «Aprender de tus workspaces»: su primer chat lee el contexto de los elegidos y lo pasa a su memoria.
  const [learnFrom, setLearnFrom] = useState<string[]>([]);
  const [isLearnOpen, setLearnOpen] = useState(false);
  const [learnQuery, setLearnQuery] = useState("");
  const workspaces = (useQuery(workspacesQuery).data ?? []).filter((workspace) => !workspace.bot && !workspace.archived && !workspace.temporal);
  const learnWords = learnQuery.trim().toLocaleLowerCase();
  const learnOptions = workspaces.filter((workspace) => !learnWords || `${workspace.name} ${workspace.path}`.toLocaleLowerCase().includes(learnWords));
  const toggleLearn = (id: string) => setLearnFrom((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : current.length < 6 ? [...current, id] : current));
  const model = BOT_MODELS[modelIndex] ?? BOT_MODELS[0];
  const [imageError, setImageError] = useState("");
  // Cada paso del carrusel remonta las fichas con una clave nueva, así la animación de entrada vuelve a correr.
  const [slide, setSlide] = useState({ dir: 1, key: 0 });

  useEffect(() => {
    dialogRef.current?.showModal();
    nameRef.current?.focus();
  }, []);

  const create = useMutation({
    mutationFn: () =>
      apiRequest<{ bot: { id: string; workspaceId: string } }>("/bots", {
        method: "POST",
        body: { name, description, mascot: isWinkfold ? winkfold : mascots[mascotIndex], color, agent: "claude", model: model?.id, image: image ?? undefined, template: initial?.template, learnFrom, fromWorkspace: initial?.fromWorkspace?.id },
      }),
    onSuccess: ({ bot }) => {
      queryClient.invalidateQueries({ queryKey: ["bots"] });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      close();
      onCreated(bot.workspaceId);
    },
  });

  const close = () => {
    dialogRef.current?.close();
    onClose();
  };
  // Si viene de una plantilla, el cursor queda al final del nombre para retocarlo directo.
  useEffect(() => {
    const input = nameRef.current;
    if (initial?.name && input) input.setSelectionRange(input.value.length, input.value.length);
  }, [initial]);
  const submit = () => {
    if (!name.trim()) {
      nameRef.current?.focus();
      return;
    }
    if (!create.isPending) create.mutate();
  };
  const step = (delta: number) => {
    if (isWinkfold) return;
    const next = wrap(mascotIndex + delta, mascots.length);
    setSlide((current) => ({ dir: delta, key: current.key + 1 }));
    setMascotIndex(next);
    setColor(colorOf(next));
    setImage(null);
  };
  const pickSet = (next: MascotSet) => {
    if (next === mascotSet) return;
    setMascotSet(next);
    setMascotIndex(0);
    setImage(null);
    if (next === "winkfold") setPickerOpen(true);
    else setColor(colorOf(0));
  };
  const takeImage = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setImageError("Usa una imagen PNG, JPG o WebP");
    if (file.size > 4 * 1024 * 1024) return setImageError("La imagen pesa más de 4 MB");
    setImageError("");
    setImage(await readImage(file));
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    takeImage(event.dataTransfer.files[0]);
  };
  const onPaste = (event: ClipboardEvent) => {
    const file = [...event.clipboardData.files].find((entry) => entry.type.startsWith("image/"));
    if (!file) return;
    event.preventDefault();
    takeImage(file);
  };
  const side = (delta: number) => {
    const index = wrap(mascotIndex + delta, mascots.length);
    return (
      <button type="button" className="bot-create-side" style={{ background: colorOf(index) }} onClick={() => step(delta)} aria-label={delta < 0 ? "Mascota anterior" : "Mascota siguiente"} tabIndex={-1}>
        <img src={mascotSrc(mascots[index] ?? "A1")} alt="" />
      </button>
    );
  };

  return (
    <dialog
      ref={dialogRef}
      className="bot-create"
      aria-labelledby="bot-create-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          submit();
        }
        const isTyping = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
        if (!isTyping && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
          event.preventDefault();
          step(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
      onPaste={onPaste}
    >
      <button type="button" className="bot-create-close" onClick={close} aria-label="Cerrar">
        <CloseIcon />
      </button>
      <h2 id="bot-create-title">Nuevo bot</h2>
      <p className="bot-create-lead">
        Tu compañero IA, con nombre, memoria y automatizaciones.
        <br />
        Vive en una carpeta de este equipo.
      </p>

      <div className="bot-create-sets" role="tablist" aria-label="Tipo de mascota">
        {([["mascotas", "Mascotas"], ["trazo", "Dibujos"], ["winkfold", "Winkfold"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={mascotSet === id} className="bot-create-set" onClick={() => pickSet(id)}>
            {label}
          </button>
        ))}
      </div>

      {isWinkfold ? (
        <div className="bot-create-carousel">
          <button type="button" className="bot-create-main is-winkfold" style={{ background: color }} onClick={() => setPickerOpen(true)} aria-label="Elegir el avatar de Winkfold" data-tip="Elegir avatar">
            {image ? <img src={image} alt="" className="is-photo" /> : <WinkfoldFace mascot={winkfold} name={name} color={color} />}
          </button>
        </div>
      ) : (
        <div className="bot-create-carousel">
          <button type="button" className="bot-create-arrow is-prev" onClick={() => step(-1)} aria-label="Mascota anterior">
            <ChevronIcon />
          </button>
          <div key={slide.key} className="bot-create-track" data-dir={slide.key ? (slide.dir < 0 ? "prev" : "next") : undefined}>
            {side(-1)}
            <span className="bot-create-main" style={{ background: color }}>
              <img src={image ?? mascotSrc(mascots[mascotIndex] ?? "A1")} alt="" className={image ? "is-photo" : undefined} />
            </span>
            {side(1)}
          </div>
          <button type="button" className="bot-create-arrow" onClick={() => step(1)} aria-label="Mascota siguiente">
            <ChevronIcon />
          </button>
        </div>
      )}
      {isPickerOpen ? (
        <Suspense fallback={null}>
          <WinkfoldPicker
            mascot={winkfold}
            botName={name}
            botColor={color}
            onClose={() => setPickerOpen(false)}
            onPick={(mascot) => {
              setWinkfold(mascot);
              setImage(null);
              setPickerOpen(false);
            }}
          />
        </Suspense>
      ) : null}

      <div className="bot-create-colors" role="radiogroup" aria-label="Color de fondo">
        {BOT_COLORS.map((swatch) => (
          <button key={swatch} type="button" role="radio" aria-checked={swatch === color} aria-label={swatch} className="bot-create-swatch" style={{ background: swatch }} onClick={() => setColor(swatch)} />
        ))}
      </div>
      <p className="bot-create-hint">
        <button type="button" onClick={() => fileRef.current?.click()}>
          Sube
        </button>
        , arrastra o pega una imagen · o {isWinkfold ? (
          <button type="button" onClick={() => setPickerOpen(true)}>
            elige un avatar
          </button>
        ) : "elige una mascota"}
        {image && (
          <>
            {" · "}
            <button type="button" onClick={() => setImage(null)}>
              Quitar imagen
            </button>
          </>
        )}
      </p>
      {imageError && <p className="bot-create-error">{imageError}</p>}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => takeImage(event.target.files?.[0])} />

      <input ref={nameRef} className="bot-create-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre del bot" maxLength={60} aria-label="Nombre del bot" />
      <textarea className="bot-create-desc" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe su trabajo (opcional)" maxLength={500} rows={description.length > 60 ? 2 : 1} aria-label="Descripción" />

      <p className="bot-create-runs">
        Corre en
        <span className="bot-create-pc">
          <MonitorIcon />
          Este PC
        </span>
        con <span className="bot-create-agent is-claude">Claude Code</span>
        <span className="bot-create-model">{model?.label}</span>
        {" · "}
        <button type="button" onClick={() => setModelIndex((modelIndex + 1) % BOT_MODELS.length)} aria-label={`Cambiar el modelo (ahora ${model?.label})`}>
          Cambiar
        </button>
      </p>

      {initial?.fromWorkspace ? (
        <p className="bot-create-linked">
          <FolderIcon />
          <span>
            <strong>Combinado con {initial.fromWorkspace.name}</strong>
            Carga sus skills, agentes, comandos, MCP y CLAUDE.md, y su primer chat lee la memoria y los últimos chats del proyecto.
          </span>
        </p>
      ) : null}
      <div className="bot-create-learn">
        <button type="button" className="bot-create-learn-toggle" aria-expanded={isLearnOpen} onClick={() => setLearnOpen(!isLearnOpen)}>
          <FolderIcon />
          {learnFrom.length ? `Aprende de ${learnFrom.length === 1 ? workspaces.find((workspace) => workspace.id === learnFrom[0])?.name : `${learnFrom.length} workspaces`}` : "Aprender de tus workspaces"}
          <ChevronIcon />
        </button>
        {isLearnOpen ? (
          <div className="bot-create-learn-panel">
            <p>Su primer chat lee las instrucciones, el README, los commits y los chats recientes de cada uno, y arma su memoria con eso. Hasta 6.</p>
            {workspaces.length > 6 ? <input value={learnQuery} onChange={(event) => setLearnQuery(event.target.value)} placeholder="Buscar workspace" aria-label="Buscar workspace" /> : null}
            <ul>
              {learnOptions.map((workspace) => {
                const isOn = learnFrom.includes(workspace.id);
                return (
                  <li key={workspace.id}>
                    <button type="button" role="checkbox" aria-checked={isOn} className={isOn ? "is-on" : ""} onClick={() => toggleLearn(workspace.id)} disabled={!isOn && learnFrom.length >= 6}>
                      <span className="bot-create-learn-check">{isOn ? <TickIcon /> : null}</span>
                      <strong>{workspace.name}</strong>
                      <em>{workspace.path.replace(/^\/home\/[^/]+/, "~")}</em>
                    </button>
                  </li>
                );
              })}
              {!learnOptions.length ? <li className="bot-create-learn-empty">{workspaces.length ? "Ninguno se llama así." : "Todavía no tienes workspaces."}</li> : null}
            </ul>
          </div>
        ) : null}
      </div>

      {create.error && <p className="bot-create-error">{create.error.message}</p>}

      <div className="bot-create-foot">
        <button type="button" className="bot-create-template-btn" onClick={onTemplates}>
          <BoxIcon />
          {initial?.template ? "Elegir otra plantilla" : "Empezar desde una plantilla"}
        </button>
        <button type="button" className="bot-create-submit" onClick={submit} disabled={create.isPending}>
          {create.isPending ? "Creando…" : "Crear bot"}
          <kbd>Ctrl ↵</kbd>
        </button>
      </div>
    </dialog>
  );
};
