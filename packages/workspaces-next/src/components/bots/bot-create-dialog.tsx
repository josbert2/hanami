import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ClipboardEvent, type DragEvent, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";

// Modal «Nuevo bot» (como el de Orca): mascota en carrusel con color de fondo, o una imagen propia (subir, arrastrar o
// pegar), nombre, descripción y con qué agente corre. Crea la carpeta del bot en ~/bots y lo suma a la fila de la barra.
// Iconos: Iconsax outline-rounded.

export const BOT_MASCOTS = ["A1", "B1", "D1", "E1", "F1", "G1", "H1", "H2", "I1", "J1", "K2", "L2", "M1", "N1", "O1", "P3", "Q1", "R3", "S2", "T1"];
export const BOT_COLORS = ["#7dd3fc", "#f5f5f4", "#c4b5fd", "#f9a8d4", "#fdba74", "#a78bfa", "#fde047", "#86efac", "#5eead4", "#94a3b8", "#262626"];

type Agent = "claude" | "codex";

const AGENT_LABEL: Record<Agent, string> = { claude: "Claude Code", codex: "Codex" };

const TEMPLATES = [
  { name: "Revisor de código", description: "Revisa los cambios de cada workspace antes de subirlos.", mascot: "E1", color: "#86efac" },
  { name: "Investigador", description: "Busca, lee y resume lo que necesitas para decidir.", mascot: "B1", color: "#7dd3fc" },
  { name: "Organizador", description: "Ordena los pendientes y avisa lo que se atrasa.", mascot: "G1", color: "#fdba74" },
  { name: "Diseñador", description: "Revisa las pantallas contra el estilo de la casa.", mascot: "K2", color: "#f9a8d4" },
];

const colorOf = (index: number) => BOT_COLORS[index % (BOT_COLORS.length - 1)];
const wrap = (index: number) => (index + BOT_MASCOTS.length) % BOT_MASCOTS.length;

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

export const BotCreateDialog = ({ onClose }: { onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [mascotIndex, setMascotIndex] = useState(5);
  const [color, setColor] = useState(BOT_COLORS[5]);
  const [image, setImage] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [agent, setAgent] = useState<Agent>("claude");
  const [isTemplatesOpen, setTemplatesOpen] = useState(false);
  const [imageError, setImageError] = useState("");
  // Cada paso del carrusel remonta las fichas con una clave nueva, así la animación de entrada vuelve a correr.
  const [slide, setSlide] = useState({ dir: 1, key: 0 });

  useEffect(() => {
    dialogRef.current?.showModal();
    nameRef.current?.focus();
  }, []);

  const create = useMutation({
    mutationFn: () =>
      apiRequest<{ bot: { id: string } }>("/bots", {
        method: "POST",
        body: { name, description, mascot: BOT_MASCOTS[mascotIndex], color, agent, image: image ?? undefined },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bots"] });
      close();
    },
  });

  const close = () => {
    dialogRef.current?.close();
    onClose();
  };
  const submit = () => {
    if (!name.trim()) {
      nameRef.current?.focus();
      return;
    }
    if (!create.isPending) create.mutate();
  };
  const step = (delta: number) => {
    const next = wrap(mascotIndex + delta);
    setSlide((current) => ({ dir: delta, key: current.key + 1 }));
    setMascotIndex(next);
    setColor(colorOf(next));
    setImage(null);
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
  const applyTemplate = (template: (typeof TEMPLATES)[number]) => {
    setName(template.name);
    setDescription(template.description);
    setMascotIndex(BOT_MASCOTS.indexOf(template.mascot));
    setColor(template.color);
    setImage(null);
    setTemplatesOpen(false);
    nameRef.current?.focus();
  };

  const side = (delta: number) => {
    const index = wrap(mascotIndex + delta);
    return (
      <button type="button" className="bot-create-side" style={{ background: colorOf(index) }} onClick={() => step(delta)} aria-label={delta < 0 ? "Mascota anterior" : "Mascota siguiente"} tabIndex={-1}>
        <img src={`/mascotas/${BOT_MASCOTS[index]}.webp`} alt="" />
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
        const isTyping = event.target instanceof HTMLInputElement;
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

      <div className="bot-create-carousel">
        <button type="button" className="bot-create-arrow is-prev" onClick={() => step(-1)} aria-label="Mascota anterior">
          <ChevronIcon />
        </button>
        <div key={slide.key} className="bot-create-track" data-dir={slide.key ? (slide.dir < 0 ? "prev" : "next") : undefined}>
          {side(-1)}
          <span className="bot-create-main" style={{ background: color }}>
            <img src={image ?? `/mascotas/${BOT_MASCOTS[mascotIndex]}.webp`} alt="" className={image ? "is-photo" : undefined} />
          </span>
          {side(1)}
        </div>
        <button type="button" className="bot-create-arrow" onClick={() => step(1)} aria-label="Mascota siguiente">
          <ChevronIcon />
        </button>
      </div>

      <div className="bot-create-colors" role="radiogroup" aria-label="Color de fondo">
        {BOT_COLORS.map((swatch) => (
          <button key={swatch} type="button" role="radio" aria-checked={swatch === color} aria-label={swatch} className="bot-create-swatch" style={{ background: swatch }} onClick={() => setColor(swatch)} />
        ))}
      </div>
      <p className="bot-create-hint">
        <button type="button" onClick={() => fileRef.current?.click()}>
          Sube
        </button>
        , arrastra o pega una imagen · o elige una mascota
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
      <input className="bot-create-desc" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe su trabajo (opcional)" maxLength={500} aria-label="Descripción" />

      <p className="bot-create-runs">
        Corre en
        <span className="bot-create-pc">
          <MonitorIcon />
          Este PC
        </span>
        con <span className={`bot-create-agent is-${agent}`}>{AGENT_LABEL[agent]}</span>
        {" · "}
        <button type="button" onClick={() => setAgent(agent === "claude" ? "codex" : "claude")}>
          Cambiar
        </button>
      </p>

      {create.error && <p className="bot-create-error">{create.error.message}</p>}

      <div className="bot-create-foot">
        <div className="bot-create-templates">
          <button type="button" className="bot-create-template-btn" onClick={() => setTemplatesOpen(!isTemplatesOpen)} aria-expanded={isTemplatesOpen}>
            <BoxIcon />
            Empezar desde una plantilla
          </button>
          {isTemplatesOpen && (
            <div className="bot-create-template-menu" role="menu">
              {TEMPLATES.map((template) => (
                <button key={template.name} type="button" role="menuitem" onClick={() => applyTemplate(template)}>
                  <span className="bot-create-template-mascot" style={{ background: template.color }}>
                    <img src={`/mascotas/${template.mascot}.webp`} alt="" />
                  </span>
                  <span>
                    <strong>{template.name}</strong>
                    <em>{template.description}</em>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" className="bot-create-submit" onClick={submit} disabled={create.isPending}>
          {create.isPending ? "Creando…" : "Crear bot"}
          <kbd>Ctrl ↵</kbd>
        </button>
      </div>
    </dialog>
  );
};
