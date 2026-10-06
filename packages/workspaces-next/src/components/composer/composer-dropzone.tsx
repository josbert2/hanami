import { DropIcon } from "./composer-icons";

interface ComposerDropzoneProps {
  isShown: boolean;
  isOn: boolean;
}

export const ComposerDropzone = ({ isShown, isOn }: ComposerDropzoneProps) => (
  <div className={`dropzone${isOn ? " is-on" : ""}`} id="dropzone" hidden={!isShown} aria-hidden="true">
    <div className="dropzone-card">
      <DropIcon />
      <strong>Suelta para adjuntar</strong>
      <span>Imágenes y archivos van al mensaje que estás escribiendo</span>
    </div>
  </div>
);
