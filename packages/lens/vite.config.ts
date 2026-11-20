import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { captureLibrary } from "./capture-library";
import { lensHistory } from "./lens-history";
import { componentGallery } from "./component-gallery";
import { designReferences } from "./design-references";
import { iconLibrary } from "./icon-library";
import { lensCors } from "./lens-cors";
import { localCompanion } from "./local-companion";
import { companionAttachments } from "./companion-attachments";
import { permissionRequests } from "./permission-requests";
import { lensKits } from "./lens-kits";
import { mockupGenerator } from "./mockup-generator";
import { requirementAssistant } from "./requirement-assistant";
import { screenRecorder } from "./screen-recorder";

export default defineConfig({
  root: "playground",
  plugins: [react(), lensCors(), requirementAssistant(), mockupGenerator(), screenRecorder(), captureLibrary(), lensHistory(), iconLibrary(), designReferences(), componentGallery(), localCompanion(), companionAttachments(), permissionRequests(), lensKits()],
  // lensCors answers cross-origin itself (localhost + the sites in lens-sitios.json); Vite's own cors would end
  // the preflight first with only localhost allowed, so external sites could never upload.
  server: { port: 4330, cors: false },
});
