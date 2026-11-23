import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { notify } from "@/components/notify/notify";
import { useSecureSend } from "@/components/send/secure-send-dialog";
import { fillPrompt } from "@/components/thread/bunker-fill-prompt";
import { useGoToView } from "@/hooks/use-go-to-view";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { useEspacioUpload } from "./use-espacio-upload";

// «Crear» de Espacio (como el de ChatGPT Space): cada tipo abre una sesión nueva con el pedido ya escrito para que
// Claude lo arme; «Espacio» es un workspace nuevo, «Cargar archivos» los sube a los adjuntos y «Conecta un
// complemento» lleva a Conectores. Menú con popover nativo: se cierra solo con Esc o al tocar afuera.

type Item = { id: string; label: string; icon: string; prompt?: string; soon?: boolean } | "sep";
type Template = { id: string; label: string; hint: string; icon: string; prompt: string };

// Iconsax outline.
const ICONS = {
  template: "M21 9V5.5C21 3.5 20 2.5 18 2.5H6c-2 0-3 1-3 3V9h18ZM3 13v5.5c0 2 1 3 3 3h3V13H3ZM13 13v8.5h5c2 0 3-1 3-3V13h-8Z",
  page: "M20 8v8c0 4-1 6-5 6H9c-4 0-5-2-5-6V8c0-4 1-6 5-6h6c4 0 5 2 5 6ZM8 9h8M8 13h8M8 17h5",
  slides: "M3 8.5h18M7 3.5h10c3 0 4 1 4 4v9c0 3-1 4-4 4H7c-3 0-4-1-4-4v-9c0-3 1-4 4-4Z",
  sheet: "M3 9h18M3 15h18M9 3v18M7 3h10c3 0 4 1 4 4v10c0 3-1 4-4 4H7c-3 0-4-1-4-4V7c0-3 1-4 4-4Z",
  site: "M10 3H5c-1.5 0-2 .5-2 2v5c0 1.5.5 2 2 2h5V3ZM21 14v5c0 1.5-.5 2-2 2h-5c-1.5 0-2-.5-2-2v-5c0-1.5.5-2 2-2h5c1.5 0 2 .5 2 2ZM10 21H5c-1.5 0-2-.5-2-2v-3c0-1.5.5-2 2-2h5v7ZM14 3h5c1.5 0 2 .5 2 2v3c0 1.5-.5 2-2 2h-5V3Z",
  image: "M9 22h6c5 0 7-2 7-7V9c0-5-2-7-7-7H9C4 2 2 4 2 9v6c0 5 2 7 7 7ZM9 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM2.67 18.95l4.93-3.31c.79-.53 1.93-.47 2.64.14l.33.29c.78.67 2.04.67 2.82 0l4.16-3.57c.78-.67 2.04-.67 2.82 0L22 13.9",
  folder: "M22 11v6c0 4-1 5-5 5H7c-4 0-5-1-5-5V7c0-4 1-5 5-5h1.5c1.5 0 1.83.44 2.4 1.2l1.5 2c.38.5.6.8 1.6.8h3c4 0 5 1 5 5Z",
  space: "M2 8.5h20M6 16.5h2M10.5 16.5h4M6.44 3.5h11.11c3.56 0 4.45.88 4.45 4.39v8.21c0 3.51-.89 4.39-4.44 4.39H6.44C2.89 20.5 2 19.62 2 16.11V7.89C2 4.38 2.89 3.5 6.44 3.5Z",
  upload: "M9 17v-6l-2 2M9 11l2 2M22 10v5c0 5-2 7-7 7H9c-5 0-7-2-7-7V9c0-5 2-7 7-7h5M22 10h-4c-3 0-4-1-4-4V2l8 8Z",
  send: "M6 10V8c0-3.31 1-6 6-6s6 2.69 6 6v2M12 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17 22H7c-4 0-5-1-5-5v-2c0-4 1-5 5-5h10c4 0 5 1 5 5v2c0 4-1 5-5 5Z",
  key: "M19.79 14.93a7.46 7.46 0 0 1-7.43 1.85l-4.71 4.7c-.34.35-1.01.56-1.49.49l-2.18-.3c-.72-.1-1.39-.78-1.5-1.5l-.3-2.18c-.07-.48.16-1.15.49-1.49l4.7-4.7a7.47 7.47 0 0 1 1.85-7.43 7.5 7.5 0 0 1 10.57 0 7.46 7.46 0 0 1 0 10.56ZM14.5 11.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  env: "m8 10-2 2 2 2M16 10l2 2-2 2M13 9l-2 6M9 22h6c5 0 7-2 7-7V9c0-5-2-7-7-7H9C4 2 2 4 2 9v6c0 5 2 7 7 7Z",
  back: "m15 18-6-6 6-6",
  plug: "M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM12 2v3M12 19v3M2 12h3M19 12h3",
};

const ITEMS: Item[] = [
  { id: "template", label: "Empezar con una plantilla", icon: ICONS.template },
  "sep",
  { id: "page", label: "Página", icon: ICONS.page, prompt: "Crea una página en Markdown sobre " },
  { id: "slides", label: "Diapositivas", icon: ICONS.slides, prompt: "Crea una presentación .pptx sobre " },
  { id: "sheet", label: "Hoja de cálculo", icon: ICONS.sheet, prompt: "Crea una hoja de cálculo .xlsx con " },
  { id: "site", label: "Sitio", icon: ICONS.site, prompt: "Crea un sitio web de una sola página (HTML) sobre " },
  { id: "image", label: "Imagen", icon: ICONS.image, prompt: "Crea una imagen de " },
  "sep",
  { id: "folder", label: "Carpeta", icon: ICONS.folder, soon: true },
  { id: "space", label: "Espacio", icon: ICONS.space },
  "sep",
  { id: "upload", label: "Cargar archivos", icon: ICONS.upload },
  { id: "send", label: "Enviar seguro", icon: ICONS.send },
  { id: "secret", label: "Contraseña", icon: ICONS.key },
  { id: "env", label: "Env", icon: ICONS.env },
  { id: "plug", label: "Conecta un complemento", icon: ICONS.plug },
];

// Plantillas: cada una abre una sesión con un pedido más armado que el de su tipo, listo para completar.
const TEMPLATES: Template[] = [
  { id: "report", label: "Informe semanal", hint: "Página", icon: ICONS.page, prompt: "Crea una página en Markdown con un informe semanal: resumen, lo que se hizo, métricas, bloqueos y próximos pasos. El tema es " },
  { id: "minutes", label: "Acta de reunión", hint: "Página", icon: ICONS.page, prompt: "Crea una página en Markdown con el acta de una reunión: asistentes, temas, decisiones y tareas con responsable y fecha. La reunión fue sobre " },
  { id: "proposal", label: "Propuesta comercial", hint: "Página", icon: ICONS.page, prompt: "Crea una propuesta comercial en Markdown: contexto del cliente, problema, solución, alcance, plazos, precio y próximos pasos. Es para " },
  { id: "pitch", label: "Pitch deck", hint: "Diapositivas", icon: ICONS.slides, prompt: "Crea un pitch deck .pptx de 10 diapositivas: problema, solución, mercado, producto, modelo de negocio, tracción, competencia, equipo, finanzas y pedido. La empresa es " },
  { id: "budget", label: "Presupuesto", hint: "Hoja de cálculo", icon: ICONS.sheet, prompt: "Crea una hoja de cálculo .xlsx de presupuesto mensual con categorías, monto previsto, monto real, diferencia y totales con fórmulas. Es para " },
  { id: "roadmap", label: "Plan de proyecto", hint: "Hoja de cálculo", icon: ICONS.sheet, prompt: "Crea una hoja de cálculo .xlsx con un plan de proyecto: fases, tareas, responsable, fecha de inicio, fecha de fin y estado. El proyecto es " },
  { id: "landing", label: "Landing", hint: "Sitio", icon: ICONS.site, prompt: "Crea una landing de una sola página (HTML) con hero, beneficios, cómo funciona, testimonios, precios, preguntas frecuentes y llamada a la acción. El producto es " },
  { id: "cv", label: "Currículum", hint: "Sitio", icon: ICONS.site, prompt: "Crea un currículum de una sola página (HTML, listo para imprimir) con perfil, experiencia, educación y habilidades. Es de " },
];

const MENU_ID = "espacio-create-menu";

export const EspacioCreateMenu = ({ folder }: { folder?: string | null }) => {
  const navigate = useNavigate();
  const goToView = useGoToView();
  const openNewWorkspace = useDialogsStore((state) => state.openNewWorkspace);
  const openSend = useSecureSend((state) => state.open);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { upload, progress } = useEspacioUpload();
  const isUploading = progress !== null;

  const [view, setView] = useState<"main" | "templates">("main");

  const closeMenu = () => menuRef.current?.hidePopover();

  // Una sesión nueva del workspace abierto, con el pedido escrito y el cursor al final; no se envía nada.
  const startWith = (prompt: string) => {
    const workspaceId = readStoredText("lens-ws-current");
    if (!workspaceId) return notify({ kind: "info", title: "Abre un workspace primero" });
    void navigate({ to: "/w/$workspaceId", params: { workspaceId } }).then(() => requestAnimationFrame(() => fillPrompt(prompt)));
  };

  const choose = (id: string, prompt?: string) => {
    if (id === "template") return setView("templates");
    closeMenu();
    if (prompt) return startWith(prompt);
    if (id === "space") return openNewWorkspace();
    if (id === "upload") return fileRef.current?.click();
    if (id === "send") return openSend();
    if (id === "secret" || id === "env") return openSend({ kind: id });
    if (id === "plug") {
      savePref(SETTINGS_SECTION_STORAGE_KEY, "connectors");
      void goToView("settings").then(() => requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-settings-nav="connectors"]')?.click()));
    }
  };

  return (
    <>
      <button type="button" className="esp-create" popoverTarget={MENU_ID} disabled={isUploading}>
        {progress ? `Subiendo ${progress.done + 1}/${progress.total}…` : "Crear"}
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div ref={menuRef} id={MENU_ID} className={view === "templates" ? "esp-menu is-templates" : "esp-menu"} popover="auto" role="menu" onToggle={(event) => event.newState === "closed" && setView("main")}>
        {view === "templates" ? (
          <>
            <button type="button" role="menuitem" className="is-back" onClick={() => setView("main")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={ICONS.back} />
              </svg>
              <span>Plantillas</span>
            </button>
            <hr />
            {TEMPLATES.map((template) => (
              <button type="button" role="menuitem" key={template.id} onClick={() => {
                closeMenu();
                startWith(template.prompt);
              }}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={template.icon} />
                </svg>
                <span>{template.label}</span>
                <em>{template.hint}</em>
              </button>
            ))}
          </>
        ) : ITEMS.map((item, index) =>
          item === "sep" ? (
            <hr key={`sep-${index}`} />
          ) : (
            <button type="button" role="menuitem" key={item.id} disabled={item.soon} onClick={() => choose(item.id, item.prompt)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={item.icon} />
              </svg>
              <span>{item.label}</span>
              {item.soon ? <em>Próximamente</em> : null}
            </button>
          ),
        )}
      </div>
      <input ref={fileRef} type="file" multiple hidden onChange={(event) => void upload(event.target.files, folder).finally(() => (event.target.value = ""))} />
    </>
  );
};
