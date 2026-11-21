import { RotateIcon } from "@/components/bots/bot-icons";

// «Sincronizando mensajes…»: arriba del hilo mientras el chat carga lento, se relee tras un corte o el servidor se
// está reiniciando. Así un chat vacío por unos segundos no parece un chat perdido.
export const SyncToast = ({ isShown, isOffline }: { isShown: boolean; isOffline: boolean }) => (
  <div className={`sync-toast${isShown ? " is-shown" : ""}`} role="status" aria-live="polite" aria-hidden={!isShown}>
    <RotateIcon />
    <span>Sincronizando mensajes…</span>
    {isOffline ? <em>El servidor se está reiniciando</em> : null}
  </div>
);
