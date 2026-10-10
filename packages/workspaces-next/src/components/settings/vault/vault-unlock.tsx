import { type FormEvent, useState } from "react";
import { KeyIcon } from "@/components/dialogs/dialog-icons";
import { unlockVault } from "./vault-queries";

// The vault is locked (PIN set and a while without use): the list waits behind the PIN, shaped like its first row.
export const VaultUnlock = ({ onUnlocked }: { onUnlocked: () => void }) => {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void unlockVault(pin).then(
      () => {
        setPin("");
        onUnlocked();
      },
      (failure: Error) => setError(failure.message),
    );
  };
  return (
    <form className="creds-row vault-row vault-unlock" onSubmit={submit}>
      <span className="creds-key">
        <KeyIcon />
      </span>
      <span className="creds-text">
        <b>La bóveda está bloqueada</b>
        <span>{error ?? "Escribe tu PIN para ver y usar las contraseñas"}</span>
      </span>
      <input className="settings-input" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value)} aria-label="PIN" placeholder="PIN" autoFocus />
      <button type="submit" className="settings-button">
        Desbloquear
      </button>
    </form>
  );
};
