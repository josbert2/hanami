import { useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { renderMarkdown } from "@/components/thread/markdown/render-markdown";
import { FRONTMATTER_PATTERN, KIND_HINT, KIND_LABEL, MEMORY_TYPES, REMOVABLE_KINDS, USER_SCOPE_KINDS } from "./knowledge-constants";
import { CloseIcon } from "./knowledge-icons";
import { createKnowledge, knowledgeFileQuery, removeKnowledgeFile, saveKnowledgeFile } from "./knowledge-queries";
import type { CreateKind, DrawerState, KnowledgeData, KnowledgeItem } from "./knowledge-types";
import { compactTokens } from "./utils/compact-tokens";
import { resolveNode } from "./utils/resolve-node";

interface KnowledgeDrawerProps {
  data: KnowledgeData | null;
  drawer: DrawerState;
  onClose: () => void;
  onHide: () => void;
  onEdit: (isEditing: boolean) => void;
  onReload: (focusPath?: string) => Promise<void>;
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

const FormError = ({ message }: { message: string }) => (
  <p className="kform-error" hidden={!message}>
    {message}
  </p>
);

const FileBox = ({ workspaceId, path }: { workspaceId: string; path: string }) => {
  const file = useQuery(knowledgeFileQuery(workspaceId, path));
  if (file.data === undefined) return <div className="kdrawer-file">Cargando…</div>;
  // Markdown files render (without their frontmatter); anything else stays as plain text.
  if (/\.md$/.test(path)) return <div className="kdrawer-file is-markdown" dangerouslySetInnerHTML={{ __html: renderMarkdown(file.data.replace(FRONTMATTER_PATTERN, "")) }}></div>;
  return <div className="kdrawer-file">{file.data}</div>;
};

const EditForm = ({ workspaceId, path, onCancel, onSaved }: { workspaceId: string; path: string; onCancel: () => void; onSaved: () => Promise<void> }) => {
  const file = useQuery(knowledgeFileQuery(workspaceId, path));
  const [error, setError] = useState("");
  const save = useMutation({ mutationFn: (text: string) => saveKnowledgeFile(workspaceId, path, text), onSuccess: onSaved, onError: (failure) => setError(errorText(failure)) });
  return (
    <form
      className="kform"
      data-ksave=""
      onSubmit={(event) => {
        event.preventDefault();
        const text = new FormData(event.currentTarget).get("text");
        save.mutate(typeof text === "string" ? text : "");
      }}
    >
      <textarea name="text" rows={18} spellCheck={false} defaultValue={file.data ?? ""} autoFocus></textarea>
      <FormError message={error} />
      <div className="kdrawer-actions">
        <button type="submit" className="kbutton is-primary">
          Guardar
        </button>
        <button type="button" className="kbutton" data-kreopen="" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
};

const ItemDetail = ({ data, item, isEditing, onEdit, onReload, onClose }: { data: KnowledgeData; item: KnowledgeItem; isEditing: boolean; onEdit: (isEditing: boolean) => void; onReload: (focusPath?: string) => Promise<void>; onClose: () => void }) => {
  const path = item.path;
  const canEdit = Boolean(path) && !["hook", "app"].includes(item.kind);
  const canRemove = Boolean(path) && (REMOVABLE_KINDS.has(item.kind) || (item.kind === "instruction" && Boolean(path?.includes("/.claude/rules/"))));
  const remove = useMutation({
    mutationFn: (filePath: string) => removeKnowledgeFile(data.workspace.id, filePath),
    onSuccess: () => {
      onClose();
      void onReload();
    },
    onError: (failure) => window.alert(errorText(failure)),
  });
  return (
    <>
      <h2>{item.title}</h2>
      <p className="kdrawer-sub">
        {`${item.scope}${path ? " · " : ""}`}
        {path ? <code>{path}</code> : null}
      </p>
      {item.subtitle ? <p>{item.subtitle}</p> : null}
      {canEdit || canRemove ? (
        <div className="kdrawer-actions">
          {canEdit && !isEditing ? (
            <button type="button" className="kbutton" data-kedit="" onClick={() => onEdit(true)}>
              Editar
            </button>
          ) : null}
          {canRemove ? (
            <button
              type="button"
              className="kbutton is-danger"
              data-kremove=""
              onClick={() => {
                if (path && window.confirm(`¿Eliminar ${path}? Esto borra el archivo.`)) remove.mutate(path);
              }}
            >
              Eliminar
            </button>
          ) : null}
        </div>
      ) : null}
      {path ? isEditing ? <EditForm workspaceId={data.workspace.id} path={path} onCancel={() => onEdit(false)} onSaved={() => onReload(path)} /> : <FileBox workspaceId={data.workspace.id} path={path} /> : null}
    </>
  );
};

const CreateForm = ({ data, kind, onCancel, onReload }: { data: KnowledgeData; kind: CreateKind; onCancel: () => void; onReload: (focusPath?: string) => Promise<void> }) => {
  const hint = KIND_HINT[kind];
  const [scope, setScope] = useState("project");
  const [memoryType, setMemoryType] = useState(MEMORY_TYPES[0]?.value ?? "project");
  const [error, setError] = useState("");
  const create = useMutation({
    mutationFn: (fields: { name: string; description: string; body: string }) =>
      createKnowledge(data.workspace.id, { kind, scope, memoryType: kind === "memory" ? memoryType : undefined, ...fields }),
    onSuccess: (created) => onReload(created.path),
    onError: (failure) => setError(errorText(failure)),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const field = (name: string) => {
      const value = form.get(name);
      return typeof value === "string" ? value : "";
    };
    create.mutate({ name: field("name"), description: field("description"), body: field("body") });
  };
  return (
    <>
      <h2>{`Nuevo ${KIND_LABEL[kind]}`}</h2>
      <p className="kdrawer-sub">{`En ${data.workspace.name}`}</p>
      <form className="kform" data-kcreate={kind} onSubmit={submit}>
        {USER_SCOPE_KINDS.has(kind) ? (
          <div className="kfield">
            <span>Dónde</span>
            <div className="kseg" role="radiogroup">
              <button type="button" role="radio" data-kscope="project" aria-checked={scope === "project"} onClick={() => setScope("project")}>
                Este proyecto<em>.claude/ del repo</em>
              </button>
              <button type="button" role="radio" data-kscope="user" aria-checked={scope === "user"} onClick={() => setScope("user")}>
                Todos mis proyectos<em>~/.claude/</em>
              </button>
            </div>
          </div>
        ) : null}
        {kind === "memory" ? (
          <div className="kfield">
            <span>Tipo</span>
            <div className="kseg is-four" role="radiogroup">
              {MEMORY_TYPES.map((type) => (
                <button key={type.value} type="button" role="radio" data-kmemory={type.value} aria-checked={memoryType === type.value} onClick={() => setMemoryType(type.value)}>
                  {type.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <label className="kfield">
          <span>Nombre</span>
          <input name="name" placeholder={hint.name} required autoComplete="off" autoFocus />
        </label>
        <label className="kfield">
          <span>Descripción</span>
          <input name="description" placeholder={hint.description} autoComplete="off" />
        </label>
        <label className="kfield">
          <span>Contenido</span>
          <textarea name="body" rows={9} placeholder={hint.body}></textarea>
        </label>
        <FormError message={error} />
        <div className="kdrawer-actions">
          <button type="submit" className="kbutton is-primary">
            {`Crear ${KIND_LABEL[kind]}`}
          </button>
          <button type="button" className="kbutton" data-kcancel="" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </form>
    </>
  );
};

const GroupList = ({ data, groupId }: { data: KnowledgeData; groupId: string }) => {
  const group = data.groups.find((candidate) => candidate.id === groupId);
  if (!group) return null;
  return (
    <>
      <h2>{group.title}</h2>
      <p className="kdrawer-sub">{`${group.subtitle} · ${group.total}`}</p>
      <div className="kdrawer-list">
        {group.items.map((item, index) => (
          <div key={index}>
            <strong>{item.title}</strong>
            <span>{item.subtitle || ""}</span>
            <em>{item.scope}</em>
          </div>
        ))}
        {group.total > group.items.length ? <p className="kdrawer-sub">{`Y ${group.total - group.items.length} más.`}</p> : null}
      </div>
    </>
  );
};

const WorkspaceList = ({ data }: { data: KnowledgeData }) => (
  <>
    <h2>{data.workspace.name}</h2>
    <p className="kdrawer-sub">{data.workspace.path}</p>
    <div className="kdrawer-list">
      {data.groups.map((group) => (
        <div key={group.id}>
          <strong>{group.title}</strong>
          <span>{`${group.total} · ${group.tokens ? `≈ ${compactTokens(group.tokens)} tokens` : group.subtitle}`}</span>
        </div>
      ))}
    </div>
  </>
);

// Drawer: what a card is, the file itself when it has one (to read, edit or remove), or the form for a new one.
export const KnowledgeDrawer = ({ data, drawer, onClose, onHide, onEdit, onReload }: KnowledgeDrawerProps) => {
  const node = data && drawer.mode === "node" ? resolveNode(data, drawer.nodeId) : null;
  const body = !data ? null : drawer.mode === "create" ? (
    <CreateForm key={drawer.kind} data={data} kind={drawer.kind} onCancel={onHide} onReload={onReload} />
  ) : node?.type === "workspace" ? (
    <WorkspaceList data={data} />
  ) : node?.type === "group" ? (
    <GroupList data={data} groupId={node.groupId} />
  ) : node?.type === "item" && drawer.mode === "node" ? (
    <ItemDetail key={drawer.nodeId} data={data} item={node.item} isEditing={drawer.isEditing} onEdit={onEdit} onReload={onReload} onClose={onHide} />
  ) : null;
  return (
    <aside className="kdrawer" id="kdrawer" hidden={drawer.mode === "closed"} data-path={node?.type === "item" ? node.item.path : drawer.mode === "create" ? "" : undefined}>
      <button type="button" className="kdrawer-close" aria-label="Cerrar" onClick={onClose}>
        <CloseIcon />
      </button>
      <div className="kdrawer-body">{body}</div>
    </aside>
  );
};
