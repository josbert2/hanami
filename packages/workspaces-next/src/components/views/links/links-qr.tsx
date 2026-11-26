import { useEffect, useRef, useState } from "react";
import { notify } from "@/components/notify/notify";
import { iconSrc, qrSrc } from "./links-api";

// The QR of a short link: drawn by the local server in the chosen color, with the destination's icon in the middle
// (high error correction keeps it readable). Downloads and copies as PNG; «Diseño» picks color and logo, like Dub.

export const QR_COLORS = ["#000000", "#c73e3a", "#e0663f", "#f0a6c8", "#f2c94c", "#3f9a5b", "#2342b0", "#a34ac2"];
const PNG_SIZE = 1024;
const LOGO_RATIO = 0.22;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No pude cargar la imagen"));
    image.src = src;
  });

const qrPng = async (text: string, color: string, logoFor: string | null) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: PNG_SIZE, height: PNG_SIZE });
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Sin canvas");
  context.drawImage(await loadImage(qrSrc(text, color)), 0, 0, PNG_SIZE, PNG_SIZE);
  if (logoFor) {
    const logo = await loadImage(iconSrc(logoFor)).catch(() => null);
    if (logo) {
      const box = PNG_SIZE * LOGO_RATIO;
      const at = (PNG_SIZE - box) / 2;
      context.fillStyle = "#ffffff";
      context.beginPath();
      context.roundRect(at, at, box, box, box * 0.22);
      context.fill();
      const inner = box * 0.7;
      context.drawImage(logo, at + (box - inner) / 2, at + (box - inner) / 2, inner, inner);
    }
  }
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No pude armar el PNG"))), "image/png"));
};

export const downloadQr = async (text: string, color: string, logoFor: string | null, name: string) => {
  const url = URL.createObjectURL(await qrPng(text, color, logoFor));
  Object.assign(document.createElement("a"), { href: url, download: `qr-${name}.png` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const copyQr = (text: string, color: string, logoFor: string | null) =>
  navigator.clipboard.write([new ClipboardItem({ "image/png": qrPng(text, color, logoFor) })]).then(
    () => notify({ kind: "info", title: "QR copiado" }),
    () => notify({ kind: "error", title: "No pude copiar el QR" }),
  );

export const QrImage = ({ text, color, logoFor }: { text: string; color: string; logoFor: string | null }) => {
  const [hasLogo, setHasLogo] = useState(true);
  return (
    <span className="links-qr-img">
      <img src={qrSrc(text, color)} alt="Código QR" draggable={false} />
      {logoFor && hasLogo ? (
        <span className="links-qr-logo">
          <img src={iconSrc(logoFor)} alt="" onError={() => setHasLogo(false)} />
        </span>
      ) : null}
    </span>
  );
};

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14" />
  </svg>
);
const CopyIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
    <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
  </svg>
);

export const QrDesignDialog = ({ text, destination, name, color, logo, onSave, onClose }: { text: string; destination: string; name: string; color: string; logo: boolean; onSave: (design: { qrColor: string; qrLogo: boolean }) => void; onClose: () => void }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [draftColor, setDraftColor] = useState(color);
  const [draftLogo, setDraftLogo] = useState(logo);
  const [hex, setHex] = useState(color);
  useEffect(() => ref.current?.showModal(), []);
  const pick = (value: string) => {
    setHex(value);
    if (/^#[0-9a-f]{6}$/i.test(value)) setDraftColor(value.toLowerCase());
  };
  const logoFor = draftLogo ? destination : null;

  return (
    <dialog
      ref={ref}
      className="links-dialog links-qr-dialog"
      aria-labelledby="links-qr-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <header className="links-dialog-head">
        <h2 id="links-qr-title">Diseño del QR</h2>
      </header>
      <div className="links-qr-design">
        <div className="links-label-row">
          <span className="links-label">Vista previa</span>
          <span className="links-icon-btns">
            <button type="button" className="links-icon-btn" aria-label="Descargar PNG" title="Descargar PNG" onClick={() => void downloadQr(text, draftColor, logoFor, name)}>
              <DownloadIcon />
            </button>
            <button type="button" className="links-icon-btn" aria-label="Copiar imagen" title="Copiar imagen" onClick={() => void copyQr(text, draftColor, logoFor)}>
              <CopyIcon />
            </button>
          </span>
        </div>
        <div className="links-qr-stage">
          <QrImage text={text} color={draftColor} logoFor={logoFor} />
        </div>
        <label className="links-switch-row">
          <span className="links-label">Logo del sitio</span>
          <input type="checkbox" role="switch" className="links-switch" checked={draftLogo} onChange={(event) => setDraftLogo(event.target.checked)} />
        </label>
        <span className="links-label">Color</span>
        <div className="links-colors">
          <label className="links-hex">
            <span style={{ background: draftColor }} aria-hidden="true" />
            <input value={hex} onChange={(event) => pick(event.target.value)} maxLength={7} spellCheck={false} aria-label="Color en hex" />
          </label>
          <div className="links-swatches" role="radiogroup" aria-label="Colores">
            {QR_COLORS.map((swatch) => (
              <button key={swatch} type="button" role="radio" aria-checked={draftColor === swatch} aria-label={swatch} style={{ background: swatch }} onClick={() => pick(swatch)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m6.5 12.5 3.5 3.5 7.5-8" />
                </svg>
              </button>
            ))}
          </div>
        </div>
      </div>
      <footer className="links-dialog-foot">
        <button type="button" className="links-btn is-ghost" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="button"
          className="links-btn"
          onClick={() => {
            onSave({ qrColor: draftColor, qrLogo: draftLogo });
            onClose();
          }}
        >
          Guardar
        </button>
      </footer>
    </dialog>
  );
};
