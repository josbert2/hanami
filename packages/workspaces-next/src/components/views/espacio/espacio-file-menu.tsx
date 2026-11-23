import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { notify } from "@/components/notify/notify";
import { useSecureSend } from "@/components/send/secure-send-dialog";
import type { Attachment } from "@/components/views/attachments/attachments-types";
import { attachmentFileUrl } from "@/components/views/attachments/utils/attachment-file-url";

// El «…» de cada archivo de Espacio: un solo popover nativo que se ancla al botón tocado. «Mover a una carpeta» cambia
// el mismo menú a la lista de carpetas. Renombrar, favorito y carpeta solo tocan los datos de Espacio, no el archivo.

const MENU_ID = "espacio-file-menu";
const ANCHOR = "--esp-file";

// Iconsax outline.
const ICONS = {
  share: "M16.44 8.9c3.6.31 5.07 2.16 5.07 6.21v.13c0 4.47-1.79 6.26-6.26 6.26H8.74c-4.47 0-6.26-1.79-6.26-6.26v-.13c0-4.02 1.45-5.87 4.99-6.2M12 15V3.62M15.35 5.85 12 2.5 8.65 5.85",
  rename: "m13.26 3.6-8.21 8.69c-.31.33-.61.98-.67 1.43l-.37 3.24c-.13 1.17.71 1.97 1.87 1.77l3.22-.55c.45-.08 1.08-.41 1.39-.75l8.21-8.69c1.42-1.5 2.06-3.21-.15-5.3-2.2-2.07-3.87-1.34-5.29.16ZM11.89 5.05a6.126 6.126 0 0 0 5.45 5.15M3 22h18",
  download: "M9 11v6l2-2M9 17l-2-2M22 10v5c0 5-2 7-7 7H9c-5 0-7-2-7-7V9c0-5 2-7 7-7h5M22 10h-4c-3 0-4-1-4-4V2l8 8Z",
  favorite: "M16.82 2H7.18C5.05 2 3.32 3.74 3.32 5.86v14.09c0 1.8 1.29 2.56 2.87 1.69l4.88-2.71c.52-.29 1.36-.29 1.87 0l4.88 2.71c1.58.88 2.87.12 2.87-1.69V5.86C20.68 3.74 18.95 2 16.82 2Z",
  move: "M14.43 5.93 20.5 12l-6.07 6.07M3.5 12h16.83",
  trash: "M21 5.98c-3.33-.33-6.68-.5-10.02-.5-1.98 0-3.96.1-5.94.3L3 5.98M8.5 4.97l.22-1.31C8.88 2.71 9 2 10.69 2h2.62c1.69 0 1.82.75 1.97 1.67l.22 1.3M18.85 9.14l-.65 10.07C18.09 20.78 18 22 15.21 22H8.79C6 22 5.91 20.78 5.8 19.21L5.15 9.14M10.33 16.5h3.33M9.5 12.5h5",
  back: "M9.57 5.93 3.5 12l6.07 6.07M20.5 12H3.67",
  folder: "M22 11v6c0 4-1 5-5 5H7c-4 0-5-1-5-5V7c0-4 1-5 5-5h1.5c1.5 0 1.83.44 2.4 1.2l1.5 2c.38.5.6.8 1.6.8h3c4 0 5 1 5 5Z",
  add: "M6 12h12M12 18V6",
  check: "m5 12.5 4.5 4.5L19 7.5",
};

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={path} />
  </svg>
);

export const fileTitle = (item: Attachment) => item.title || item.original;

export const useEspacioFileMenu = ({ folders, onRename }: { folders: string[]; onRename: (item: Attachment) => void }) => {
  const queryClient = useQueryClient();
  const openSend = useSecureSend((state) => state.open);
  const menuRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const [target, setTarget] = useState<Attachment | null>(null);
  const [step, setStep] = useState<"main" | "folders">("main");
  const [newFolder, setNewFolder] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["espacio"] });
  const close = () => menuRef.current?.hidePopover();
  const fail = (title: string) => (error: unknown) => notify({ kind: "error", title, body: error instanceof Error ? error.message : String(error) });
  const patch = (item: Attachment, body: Record<string, unknown>) =>
    apiRequest(`/attachments/${encodeURIComponent(item.name)}`, { method: "PATCH", body }).then(refresh);

  const openFor = (item: Attachment, button: HTMLElement) => {
    if (anchorRef.current) anchorRef.current.style.removeProperty("anchor-name");
    button.style.setProperty("anchor-name", ANCHOR);
    anchorRef.current = button;
    setTarget(item);
    setStep("main");
    setNewFolder("");
    menuRef.current?.showPopover();
  };

  // Compartir abre «Enviar seguro» con el archivo: link cifrado con vencimiento, vistas, tiempo y contraseña.
  const share = (item: Attachment) => {
    close();
    openSend({ kind: "file", title: fileTitle(item), file: { name: fileTitle(item), type: "", url: attachmentFileUrl(item), size: item.size } });
  };

  const download = (item: Attachment) => {
    close();
    const link = document.createElement("a");
    link.href = `${attachmentFileUrl(item)}?descargar=${encodeURIComponent(fileTitle(item))}`;
    link.download = fileTitle(item);
    link.click();
  };

  const remove = async (item: Attachment) => {
    close();
    const isConfirmed = await confirmAction({
      title: "Eliminar archivo",
      detail: `«${fileTitle(item)}» se borra de este equipo y los chats que lo usan ya no lo van a poder abrir. No se puede deshacer.`,
      confirmLabel: "Eliminar",
    });
    if (!isConfirmed) return false;
    return apiRequest(`/attachments/${encodeURIComponent(item.name)}`, { method: "DELETE" })
      .then(() => {
        void refresh();
        void queryClient.invalidateQueries({ queryKey: ["attachments"] });
        return true;
      })
      .catch((error: unknown) => {
        fail("No se pudo eliminar")(error);
        return false;
      });
  };

  const moveTo = (item: Attachment, folder: string | null) => {
    close();
    patch(item, { folder }).then(
      () => notify({ kind: "info", title: folder ? `Movido a «${folder}»` : "Quitado de la carpeta" }),
      fail("No se pudo mover"),
    );
  };

  const menu = (
    <div ref={menuRef} id={MENU_ID} className="esp-menu is-file" popover="auto" role="menu" onToggle={(event) => event.newState === "closed" && setStep("main")}>
      {target && step === "main" ? (
        <>
          <button type="button" role="menuitem" onClick={() => share(target)}>
            <Icon path={ICONS.share} />
            <span>Compartir</span>
          </button>
          <button type="button" role="menuitem" onClick={() => (close(), onRename(target))}>
            <Icon path={ICONS.rename} />
            <span>Renombrar</span>
          </button>
          <button type="button" role="menuitem" onClick={() => download(target)}>
            <Icon path={ICONS.download} />
            <span>Descargar</span>
          </button>
          <hr />
          <button type="button" role="menuitem" onClick={() => (close(), void patch(target, { favorite: !target.favorite }).catch(fail("No se pudo guardar")))}>
            <Icon path={ICONS.favorite} />
            <span>{target.favorite ? "Quitar de Favoritos" : "Añadir a Favoritos"}</span>
          </button>
          <button type="button" role="menuitem" onClick={() => setStep("folders")}>
            <Icon path={ICONS.move} />
            <span>Mover a una carpeta</span>
          </button>
          <hr />
          <button type="button" role="menuitem" className="is-danger" onClick={() => void remove(target)}>
            <Icon path={ICONS.trash} />
            <span>Eliminar</span>
          </button>
        </>
      ) : null}
      {target && step === "folders" ? (
        <>
          <button type="button" role="menuitem" className="is-back" onClick={() => setStep("main")}>
            <Icon path={ICONS.back} />
            <span>Mover a una carpeta</span>
          </button>
          <hr />
          {folders.map((folder) => (
            <button type="button" role="menuitem" key={folder} onClick={() => moveTo(target, folder)}>
              <Icon path={ICONS.folder} />
              <span className="esp-ellipsis">{folder}</span>
              {target.folder === folder ? <Icon path={ICONS.check} /> : null}
            </button>
          ))}
          {target.folder ? (
            <button type="button" role="menuitem" onClick={() => moveTo(target, null)}>
              <Icon path={ICONS.back} />
              <span>Sacar de la carpeta</span>
            </button>
          ) : null}
          <form
            className="esp-menu-new"
            onSubmit={(event) => {
              event.preventDefault();
              if (newFolder.trim()) moveTo(target, newFolder.trim());
            }}
          >
            <Icon path={ICONS.add} />
            <input value={newFolder} onChange={(event) => setNewFolder(event.target.value)} placeholder="Carpeta nueva" maxLength={80} aria-label="Carpeta nueva" />
          </form>
        </>
      ) : null}
    </div>
  );

  return { openFor, menu, targetName: target?.name ?? null, patch, fail, share, download, remove };
};
