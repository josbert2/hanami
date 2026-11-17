import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/components/notify/notify";
import { potetoQuery, savePotetoVerify } from "@/components/settings/poteto/poteto-queries";

// Poteto's «Probar en el navegador» at hand: on, every session that changes the app tries it in a browser and leaves
// captures and video (Ajustes → Poteto). Hidden while the server doesn't know Poteto.
export const VerifyChip = ({ workspaceId }: { workspaceId: string }) => {
  const queryClient = useQueryClient();
  const { data } = useQuery({ ...potetoQuery(workspaceId), retry: false, staleTime: 30_000 });
  if (!data?.verify) return null;
  const isOn = data.verify.enabled;
  const toggle = () =>
    void savePotetoVerify(workspaceId, { enabled: !isOn }).then(
      (next) => {
        queryClient.setQueryData(potetoQuery(workspaceId).queryKey, next);
        void queryClient.invalidateQueries({ queryKey: ["workspaces"], predicate: (query) => query.queryKey.includes("poteto") });
      },
      () => notify({ kind: "error", title: "No pude cambiar la prueba en el navegador" }),
    );
  return (
    <button
      type="button"
      className={isOn ? "verify-chip is-on" : "verify-chip"}
      aria-pressed={isOn}
      title={isOn ? "Probar en el navegador: encendido. El agente prueba sus cambios y deja capturas y video." : "Probar en el navegador: apagado. Enciéndelo para que el agente pruebe sus cambios y deje capturas y video."}
      onClick={toggle}
    >
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <rect x="3" y="4.5" width="18" height="15" rx="3.5" />
        <path d="M3 9h18" />
        <path d="m10 13.2 1.6 1.6 3-3.1" />
      </svg>
      <span>Probar</span>
      <i className="verify-chip-dot" aria-hidden="true" />
    </button>
  );
};
