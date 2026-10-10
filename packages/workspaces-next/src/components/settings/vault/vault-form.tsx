import { type FormEvent, useState } from "react";
import { EyeIcon } from "@/components/dialogs/dialog-icons";
import { generatePassword } from "@/utils/generate-password";
import { GENERATED_PASSWORD_LENGTH } from "./vault-constants";
import type { VaultDraft, VaultEntry } from "./vault-types";

interface VaultFormProps {
  entry: VaultEntry | null;
  workspaces: { id: string; name: string }[];
  onSave: (draft: VaultDraft) => Promise<string | null>;
  onCancel: () => void;
}

// New login or the one being edited. Editing leaves the password empty: saved as is unless you type or generate one.
export const VaultForm = ({ entry, workspaces, onSave, onCancel }: VaultFormProps) => {
  const [password, setPassword] = useState("");
  const [isPasswordShown, setIsPasswordShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "");
    setIsSaving(true);
    const failure = await onSave({
      id: entry?.id,
      workspaceId: text("workspaceId") || null,
      label: text("label"),
      url: text("url"),
      username: text("username"),
      password,
      env: text("env"),
      notes: text("notes"),
    });
    setIsSaving(false);
    setError(failure);
  };

  return (
    <form className="vault-form" autoComplete="off" onSubmit={(event) => void submit(event)}>
      <div className="vault-form-grid">
        <label>
          <span>Nombre</span>
          <input name="label" defaultValue={entry?.label ?? ""} placeholder="GitHub, Panel de Wasin…" maxLength={60} />
        </label>
        <label>
          <span>Sitio</span>
          <input name="url" defaultValue={entry?.url ?? ""} placeholder="https://github.com/login" spellCheck={false} />
        </label>
        <label>
          <span>Usuario o email</span>
          <input name="username" defaultValue={entry?.username ?? ""} required spellCheck={false} autoComplete="off" />
        </label>
        <label>
          <span>Contraseña</span>
          <span className="vault-password">
            <input
              name="password"
              type={isPasswordShown ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={entry ? "Déjala vacía para no cambiarla" : ""}
              required={!entry}
              autoComplete="new-password"
              spellCheck={false}
            />
            <button type="button" className="vault-icon-button" aria-label={isPasswordShown ? "Ocultar contraseña" : "Ver contraseña"} onClick={() => setIsPasswordShown((wasShown) => !wasShown)}>
              <EyeIcon />
            </button>
            <button
              type="button"
              className="vault-generate"
              onClick={() => {
                setPassword(generatePassword(GENERATED_PASSWORD_LENGTH));
                setIsPasswordShown(true);
              }}
            >
              Generar
            </button>
          </span>
        </label>
        <label>
          <span>Workspace</span>
          <select name="workspaceId" defaultValue={entry?.workspaceId ?? ""}>
            <option value="">Personal</option>
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Entorno</span>
          <select name="env" defaultValue={entry?.env ?? ""}>
            <option value="">Según el sitio</option>
            <option value="local">Local</option>
            <option value="prod">Producción</option>
          </select>
        </label>
        <label className="vault-form-wide">
          <span>Notas</span>
          <textarea name="notes" defaultValue={entry?.notes ?? ""} rows={2} maxLength={2000} />
        </label>
      </div>
      <div className="vault-form-foot">
        <span className="vault-form-error" role="alert">
          {error ?? ""}
        </span>
        <button type="button" className="settings-button is-ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="settings-button" disabled={isSaving}>
          {entry ? "Guardar cambios" : "Guardar"}
        </button>
      </div>
    </form>
  );
};
