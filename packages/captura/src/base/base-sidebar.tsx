import { Camera, FolderPlus, Hash, Inbox, Layers, Link2, Pencil, Settings, Trash2, Video } from "lucide-react";
import { type ReactNode, useState } from "react";
import { api } from "@/api";
import { BASE_SIDEBAR_WIDTH_PX, FOLDER_COLORS } from "@/constants";
import type { BaseView, CaptureRecord, Folder } from "@/types";
import { cn } from "@/utils/cn";

interface BaseSidebarProps {
  view: BaseView;
  records: CaptureRecord[];
  folders: Folder[];
  onViewChange: (view: BaseView) => void;
}

const isSameView = (first: BaseView, second: BaseView) => JSON.stringify(first) === JSON.stringify(second);

const NavItem = ({ label, icon, count, isActive, onClick, actions }: { label: string; icon: ReactNode; count?: number; isActive: boolean; onClick: () => void; actions?: ReactNode }) => (
  <div
    role="button"
    tabIndex={0}
    onClick={onClick}
    onKeyDown={(event) => event.key === "Enter" && onClick()}
    className={cn(
      "group flex h-8 cursor-pointer items-center gap-2.5 rounded-medium px-2.5 text-body transition-colors [&>svg]:size-4 [&>svg]:shrink-0",
      isActive ? "bg-sky-500/12 font-medium text-sky-600 dark:text-sky-400" : "text-[var(--text-default)] hover:bg-[var(--surface-stack)]",
    )}
  >
    {icon}
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {actions && <span className="hidden items-center gap-0.5 group-hover:flex">{actions}</span>}
    {count !== undefined && <span className="text-callout text-[var(--text-subtle)] tabular-nums group-hover:hidden">{count}</span>}
  </div>
);

const SectionTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mt-4 mb-1 flex items-center justify-between px-2.5 text-callout font-semibold text-[var(--text-subtext)]">
    {children}
    {action}
  </div>
);

export const BaseSidebar = ({ view, records, folders, onViewChange }: BaseSidebarProps) => {
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderName, setFolderName] = useState("");
  const tagCounts = new Map<string, number>();
  for (const record of records) {
    for (const tag of new Set([...record.tags, ...record.aiTags])) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  const tags = [...tagCounts.entries()].sort((first, second) => second[1] - first[1]);

  const startNewFolder = () => {
    const folder = { id: crypto.randomUUID(), name: "Nueva carpeta", color: FOLDER_COLORS[folders.length % FOLDER_COLORS.length] };
    void api.saveFolder(folder);
    setEditingFolderId(folder.id);
    setFolderName(folder.name);
  };
  const finishRename = (folder: Folder) => {
    setEditingFolderId(null);
    const name = folderName.trim();
    if (name && name !== folder.name) void api.saveFolder({ ...folder, name });
  };

  return (
    <nav className="flex shrink-0 flex-col overflow-y-auto border-r border-[var(--border-default)] bg-[var(--surface-container)] px-2 py-3" style={{ width: BASE_SIDEBAR_WIDTH_PX }}>
      <NavItem label="Todo" icon={<Layers />} count={records.length} isActive={isSameView(view, { kind: "all" })} onClick={() => onViewChange({ kind: "all" })} />
      <NavItem
        label="Capturas"
        icon={<Camera />}
        count={records.filter((record) => record.kind !== "recording").length}
        isActive={isSameView(view, { kind: "screenshots" })}
        onClick={() => onViewChange({ kind: "screenshots" })}
      />
      <NavItem
        label="Grabaciones"
        icon={<Video />}
        count={records.filter((record) => record.kind === "recording").length}
        isActive={isSameView(view, { kind: "recordings" })}
        onClick={() => onViewChange({ kind: "recordings" })}
      />
      <NavItem
        label="Compartidos"
        icon={<Link2 />}
        count={records.filter((record) => record.shareUrl).length}
        isActive={isSameView(view, { kind: "shared" })}
        onClick={() => onViewChange({ kind: "shared" })}
      />

      <SectionTitle
        action={
          <button type="button" title="Nueva carpeta" onClick={startNewFolder} className="grid size-6 place-items-center rounded-small hover:bg-[var(--surface-stack)] [&>svg]:size-3.5">
            <FolderPlus />
          </button>
        }
      >
        Carpetas
      </SectionTitle>
      {folders.length === 0 && <p className="px-2.5 text-callout text-[var(--text-subtle)]">Organiza tus capturas en carpetas.</p>}
      {folders.map((folder) =>
        editingFolderId === folder.id ? (
          <input
            key={folder.id}
            autoFocus
            value={folderName}
            onChange={(event) => setFolderName(event.target.value)}
            onBlur={() => finishRename(folder)}
            onKeyDown={(event) => {
              if (event.key === "Enter") finishRename(folder);
              if (event.key === "Escape") setEditingFolderId(null);
            }}
            className="h-8 rounded-medium border border-sky-500 bg-[var(--surface-menu)] px-2.5 text-body outline-none"
          />
        ) : (
          <NavItem
            key={folder.id}
            label={folder.name}
            icon={<span className="size-2.5 rounded-full" style={{ background: folder.color }} />}
            count={records.filter((record) => record.folderId === folder.id).length}
            isActive={isSameView(view, { kind: "folder", id: folder.id })}
            onClick={() => onViewChange({ kind: "folder", id: folder.id })}
            actions={
              <>
                <button
                  type="button"
                  title="Renombrar"
                  onClick={(event) => {
                    event.stopPropagation();
                    setEditingFolderId(folder.id);
                    setFolderName(folder.name);
                  }}
                  className="grid size-6 place-items-center rounded-small hover:bg-[var(--surface-menu)] [&>svg]:size-3.5"
                >
                  <Pencil />
                </button>
                <button
                  type="button"
                  title="Eliminar carpeta (las capturas no se borran)"
                  onClick={(event) => {
                    event.stopPropagation();
                    void api.deleteFolder(folder.id);
                    if (isSameView(view, { kind: "folder", id: folder.id })) onViewChange({ kind: "all" });
                  }}
                  className="grid size-6 place-items-center rounded-small hover:bg-[var(--surface-menu)] hover:text-red-500 [&>svg]:size-3.5"
                >
                  <Trash2 />
                </button>
              </>
            }
          />
        ),
      )}

      {tags.length > 0 && (
        <>
          <SectionTitle>Etiquetas</SectionTitle>
          {tags.map(([tag, count]) => (
            <NavItem key={tag} label={tag} icon={<Hash />} count={count} isActive={isSameView(view, { kind: "tag", tag })} onClick={() => onViewChange({ kind: "tag", tag })} />
          ))}
        </>
      )}

      <div className="mt-auto flex flex-col gap-0.5 pt-4">
        <NavItem label="Bandeja de capturas" icon={<Inbox />} isActive={false} onClick={() => void api.toggleTray()} />
        <NavItem label="Ajustes" icon={<Settings />} isActive={isSameView(view, { kind: "settings" })} onClick={() => onViewChange({ kind: "settings" })} />
      </div>
    </nav>
  );
};
