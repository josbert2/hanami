import { MINE_PREFIX, STATE_TEMPLATES } from "../states-constants";
import type { StateTemplate, TemplateEntry } from "../states-types";
import { savedTemplates } from "./saved-templates";

const templateSettings = (template: StateTemplate) => ({
  stateUnify: "on",
  statePalette: template.palette ?? "custom",
  stateColors: { ...template.colors },
  stateLoaders: { ...template.loaders },
  stateMochi: structuredClone(template.mochi ?? {}),
  loader: template.loader,
  loaderColor: template.loaderColor,
});

// Built-in ones by id, yours as "mine:<id>".
export const allTemplates = (): TemplateEntry[] => [
  ...STATE_TEMPLATES.map((template) => ({ id: template.id, label: template.label, hint: template.hint, settings: templateSettings(template) })),
  ...savedTemplates().map((template) => ({ id: `${MINE_PREFIX}${template.id}`, label: template.name, hint: "Tu plantilla", settings: template.settings, isMine: true })),
];
