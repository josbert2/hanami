import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { notify } from "@/components/notify/notify";

// Sube archivos a los adjuntos (los mismos de la vista Adjuntos) uno por uno, con el avance; si viene una carpeta de
// Espacio, cada archivo queda en ella.
export const useEspacioUpload = () => {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const upload = async (files: FileList | File[] | null, folder?: string | null) => {
    const list = [...(files ?? [])];
    if (!list.length) return;
    let failed = 0;
    for (const [index, file] of list.entries()) {
      setProgress({ done: index, total: list.length });
      const answer = await fetch(`/api/uploads?name=${encodeURIComponent(file.name)}`, { method: "POST", body: file }).catch(() => null);
      if (!answer?.ok) {
        failed += 1;
        continue;
      }
      if (folder) {
        const { path } = (await answer.json()) as { path: string };
        await apiRequest(`/attachments/${encodeURIComponent(path.split("/").pop() ?? "")}`, { method: "PATCH", body: { folder } }).catch(() => {});
      }
    }
    setProgress(null);
    void queryClient.invalidateQueries({ queryKey: ["espacio"] });
    const where = folder ? ` a «${folder}»` : "";
    notify(
      failed
        ? { kind: "error", title: `No se pudieron subir ${failed} de ${list.length}`, body: "Revisa que pesen menos de 50 MB y que Workspaces esté levantado." }
        : { kind: "info", title: list.length === 1 ? `Archivo subido${where}` : `${list.length} archivos subidos${where}` },
    );
  };

  return { upload, progress };
};
