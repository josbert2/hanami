import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { captureLibrary } from "./capture-library";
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
  plugins: [react(), lensCors(), requirementAssistant(), mockupGenerator(), screenRecorder(), captureLibrary(), iconLibrary(), designReferences(), componentGallery(), localCompanion(), companionAttachments(), permissionRequests(), lensKits()],
  server: { port: 4330 },
});
