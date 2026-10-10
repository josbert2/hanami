import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useState } from "react";
import { notify } from "@/components/notify/notify";
import { useNow } from "@/hooks/use-now";
import { relativeTime } from "@/utils/relative-time";
import { MIN_PIN_LENGTH, PAIR_CODE_TICK_MS } from "./vault-constants";
import { lockVault, newPairCode, setVaultPin, unlinkExtension, vaultSecurityQuery } from "./vault-queries";
import type { PairCode, VaultSecurity } from "./vault-types";

const usePairCountdown = (pairCode: PairCode | null) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!pairCode) return;
    const timer = window.setInterval(() => setNow(Date.now()), PAIR_CODE_TICK_MS);
    return () => window.clearInterval(timer);
  }, [pairCode]);
  return pairCode ? Math.max(0, Math.ceil((pairCode.expiresAt - now) / 1000)) : 0;
};

const PinForm = ({ security, onDone }: { security: VaultSecurity; onDone: () => void }) => {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const applyPin = (nextPin: string) => {
    const isRemoving = !nextPin;
    void setVaultPin(currentPin, nextPin).then(
      () => {
        setCurrentPin("");
        setNewPin("");
        setError(null);
        notify({ kind: "info", title: isRemoving ? "PIN quitado" : security.hasPin ? "PIN cambiado" : "PIN puesto: la bóveda se bloquea a los 15 min sin uso" });
        onDone();
      },
      (failure: Error) => setError(failure.message),
    );
  };
  return (
    <form
      className="vault-pin"
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        applyPin(newPin);
      }}
    >
      {security.hasPin ? <input className="settings-input" type="password" inputMode="numeric" autoComplete="off" value={currentPin} onChange={(event) => setCurrentPin(event.target.value)} placeholder="PIN actual" aria-label="PIN actual" /> : null}
      <input className="settings-input" type="password" inputMode="numeric" autoComplete="new-password" value={newPin} onChange={(event) => setNewPin(event.target.value)} placeholder={security.hasPin ? "PIN nuevo" : `PIN (${MIN_PIN_LENGTH} o más)`} aria-label="PIN nuevo" minLength={MIN_PIN_LENGTH} />
      <button type="submit" className="settings-button" disabled={newPin.length < MIN_PIN_LENGTH}>
        {security.hasPin ? "Cambiar" : "Poner PIN"}
      </button>
      {security.hasPin ? (
        <button type="button" className="settings-button is-ghost" disabled={!currentPin} onClick={() => applyPin("")}>
          Quitar
        </button>
      ) : null}
      {error ? (
        <span className="vault-form-error" role="alert">
          {error}
        </span>
      ) : null}
    </form>
  );
};

// Below the list: the linked extension (Lens · Nueva pestaña fills and saves logins on any site) and the PIN lock.
export const VaultSecurityCard = () => {
  const queryClient = useQueryClient();
  const security = useQuery(vaultSecurityQuery);
  const now = useNow();
  const [pairCode, setPairCode] = useState<(PairCode & { issuedAt: number }) | null>(null);
  const secondsLeft = usePairCountdown(pairCode);
  const reload = () => void queryClient.invalidateQueries({ queryKey: ["vault"] });
  const extensions = security.data?.extensions ?? [];
  // The code disappears as soon as an extension links with it (the list refreshes on the server's "vault" event).
  const hasLinkedSinceCode = Boolean(pairCode) && extensions.some((extension) => extension.createdAt >= (pairCode?.issuedAt ?? 0));
  const isPairing = Boolean(pairCode) && secondsLeft > 0 && !hasLinkedSinceCode;

  if (!security.data) return null;
  return (
    <div className="vault-security">
      <div className="vault-security-block">
        <div>
          <b>Extensión</b>
          <p>Lens · Nueva pestaña llena tus logins en cualquier sitio y ofrece guardar los nuevos. Se vincula una vez con un código.</p>
        </div>
        {extensions.map((extension) => (
          <div className="vault-linked" key={extension.id}>
            <span>
              {extension.name} · vinculada {relativeTime(extension.createdAt, now)} · usada {relativeTime(extension.lastUsedAt, now)}
            </span>
            <button type="button" className="settings-button is-ghost" onClick={() => void unlinkExtension(extension.id).then(reload)}>
              Desvincular
            </button>
          </div>
        ))}
        {isPairing ? (
          <div className="vault-pair">
            <code aria-label="Código de vínculo">{pairCode?.code}</code>
            <span>Escríbelo en la extensión (clic en la llave de cualquier login). Vence en {secondsLeft} s.</span>
          </div>
        ) : (
          <button type="button" className="settings-button" onClick={() => void newPairCode().then((code) => setPairCode({ ...code, issuedAt: Date.now() }))}>
            {extensions.length ? "Vincular otra" : "Vincular extensión"}
          </button>
        )}
      </div>
      <div className="vault-security-block">
        <div>
          <b>PIN</b>
          <p>{security.data.hasPin ? "La bóveda se bloquea a los 15 minutos sin uso, aquí y en la extensión." : "Sin PIN la bóveda queda siempre abierta en esta PC. Con PIN se bloquea a los 15 minutos sin uso."}</p>
        </div>
        <PinForm security={security.data} onDone={reload} />
        {security.data.hasPin && !security.data.isLocked ? (
          <button type="button" className="settings-button is-ghost" onClick={() => void lockVault().then(reload)}>
            Bloquear ahora
          </button>
        ) : null}
      </div>
    </div>
  );
};
