import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { notify } from "@/components/notify/notify";
import { fillPrompt } from "@/components/thread/bunker-fill-prompt";
import { useGoToView } from "@/hooks/use-go-to-view";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";

// «Crear» de Espacio (como el de ChatGPT Space): cada tipo abre una sesión nueva con el pedido ya escrito para que
// Claude lo arme; «Espacio» es un workspace nuevo, «Cargar archivos» los sube a los adjuntos y «Conecta un
// complemento» lleva a Conectores. Menú con popover nativo: se cierra solo con Esc o al tocar afuera.

type Item = { id: string; label: string; icon: string; prompt?: string; soon?: boolean } | "sep";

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
  plug: "M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM12 2v3M12 19v3M2 12h3M19 12h3",
};

const ITEMS: Item[] = [
  { id: "template", label: "Empezar con una plantilla", icon: ICONS.template, soon: true },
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
  { id: "plug", label: "Conecta un complemento", icon: ICONS.plug },
];

const MENU_ID = "espacio-create-menu";

export const EspacioCreateMenu = () => {
  const navigate = useNavigate();
  const goToView = useGoToView();
  const queryClient = useQueryClient();
  const openNewWorkspace = useDialogsStore((state) => state.openNewWorkspace);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const closeMenu = () => menuRef.current?.hidePopover();

  // Una sesión nueva del workspace abierto, con el pedido escrito y el cursor al final; no se envía nada.
  const startWith = (prompt: string) => {
    const workspaceId = readStoredText("lens-ws-current");
    if (!workspaceId) return notify({ kind: "info", title: "Abre un workspace primero" });
    void navigate({ to: "/w/$workspaceId", params: { workspaceId } }).then(() => requestAnimationFrame(() => fillPrompt(prompt)));
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setIsUploading(true);
    let failed = 0;
    for (const file of files) {
      const answer = await fetch(`/api/uploads?name=${encodeURIComponent(file.name)}`, { method: "POST", body: file }).catch(() => null);
      if (!answer?.ok) failed += 1;
    }
    setIsUploading(false);
    void queryClient.invalidateQueries({ queryKey: ["espacio", "archivos"] });
    notify(failed ? { kind: "error", title: `No se pudieron subir ${failed} de ${files.length}`, body: "Revisa que Workspaces esté levantado y prueba otra vez." } : { kind: "info", title: files.length === 1 ? "Archivo subido" : `${files.length} archivos subidos` });
  };

  const choose = (id: string, prompt?: string) => {
    closeMenu();
    if (prompt) return startWith(prompt);
    if (id === "space") return openNewWorkspace();
    if (id === "upload") return fileRef.current?.click();
    if (id === "plug") {
      savePref(SETTINGS_SECTION_STORAGE_KEY, "connectors");
      void goToView("settings").then(() => requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-settings-nav="connectors"]')?.click()));
    }
  };

  return (
    <>
      <button type="button" className="esp-create" popoverTarget={MENU_ID} disabled={isUploading}>
        {isUploading ? "Subiendo…" : "Crear"}
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div ref={menuRef} id={MENU_ID} className="esp-menu" popover="auto" role="menu">
        {ITEMS.map((item, index) =>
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
      <input ref={fileRef} type="file" multiple hidden onChange={(event) => void upload(event.target.files).finally(() => (event.target.value = ""))} />
    </>
  );
};
