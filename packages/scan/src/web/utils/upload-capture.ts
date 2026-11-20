import { CAPTURE_UPLOAD_ENDPOINT } from "~web/constants";
import { buildLensApiUrl } from "./build-lens-api-url";
import { recordLensHistory } from "./lens-history";
import { buildWorkspaceQuery } from "./recording-workspaces";

export interface UploadedCapture {
  imageUrl: string;
  imagePath: string;
}

export const canvasToPngBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo generar la imagen"))), "image/png");
  });

export const uploadCapture = async (captureBlob: Blob, captureType: string): Promise<UploadedCapture> => {
  const captureId = `captura-${Date.now().toString(36)}`;
  const response = await fetch(
    buildLensApiUrl(
      `${CAPTURE_UPLOAD_ENDPOINT}?id=${captureId}&tipo=${captureType}&pagina=${encodeURIComponent(window.location.href)}${buildWorkspaceQuery()}`,
    ),
    { method: "POST", headers: { "Content-Type": "image/png" }, body: captureBlob },
  );
  if (!response.ok) throw new Error(`No se pudo guardar la captura (${response.status})`);
  const uploadedCapture: UploadedCapture = await response.json();
  recordLensHistory({
    kind: "creado",
    title: `Captura · ${captureType || "pantalla"}`,
    previewUrl: uploadedCapture.imageUrl,
    link: uploadedCapture.imageUrl,
    meta: "Captura",
  });
  return uploadedCapture;
};
