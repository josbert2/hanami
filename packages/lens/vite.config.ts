import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { captureLibrary } from "./capture-library";
import { lensCors } from "./lens-cors";
import { mockupGenerator } from "./mockup-generator";
import { requirementAssistant } from "./requirement-assistant";
import { screenRecorder } from "./screen-recorder";

export default defineConfig({
  root: "playground",
  plugins: [react(), lensCors(), requirementAssistant(), mockupGenerator(), screenRecorder(), captureLibrary()],
  server: { port: 4330 },
});
