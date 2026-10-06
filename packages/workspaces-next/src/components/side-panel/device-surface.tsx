import { useEffect, useRef } from "react";
import { useSidePanelStore } from "./side-panel-store";

// Dispositivo: the running app in a phone frame (loaded once the surface is opened, like the legacy).
export const DeviceSurface = ({ isActive }: { isActive: boolean }) => {
  const previewUrl = useSidePanelStore((state) => state.previewUrl);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (isActive && previewUrl && iframe && iframe.getAttribute("src") !== previewUrl)
      iframe.src = previewUrl;
  }, [isActive, previewUrl]);

  return (
    <div className="surface-device" id="surface-device">
      <div className="device-frame">
        <span className="device-notch"></span>
        <iframe id="device-iframe" title="Vista en celular" ref={iframeRef}></iframe>
        <div className="device-empty" id="device-empty" hidden={isActive && Boolean(previewUrl)}>
          Levanta tu app en la Terminal o escribe una URL en el Navegador.
        </div>
      </div>
    </div>
  );
};
