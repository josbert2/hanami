import type { StateSettings, TemplateStatus } from "../states-types";
import { allTemplates } from "./all-templates";
import { configKey } from "./config-key";

export const templateStatus = (settings: StateSettings): TemplateStatus | null => {
  const key = configKey(settings);
  const templates = allTemplates();
  const exact = templates.find((template) => configKey(template.settings) === key);
  if (exact) return { template: exact, isModified: false };
  const base = templates.find((template) => template.id === settings.stateTemplate);
  return base ? { template: base, isModified: true } : null;
};

export const templateSummary = (settings: StateSettings) => {
  const status = templateStatus(settings);
  if (!status) return "Sin plantilla";
  return status.isModified ? `Basada en ${status.template.label} · modificada` : status.template.label;
};
