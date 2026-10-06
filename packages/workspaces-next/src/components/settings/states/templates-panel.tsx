import { loaderColorOf } from "@/components/loaders/loader-appearance";
import { STATE_INFO, STATE_KEYS, TEMPLATE_MOCHI_PX } from "./states-constants";
import { deleteSavedTemplate, loadStudioTemplate, saveDraftAsTemplate } from "./states-store";
import type { StateSettings, TemplateEntry, TemplateStatus } from "./states-types";
import { registerMochiStates } from "./state-mochis";
import { SaveIcon } from "./studio-icons";
import { StudioLoader } from "./studio-loader";
import { StudioMochi } from "./studio-mochi";
import { allTemplates } from "./utils/all-templates";
import { configKey } from "./utils/config-key";
import { loaderOptions } from "./utils/loader-options";
import { stateColorOf } from "./utils/state-color-of";
import { templateStatus, templateSummary } from "./utils/template-status";

interface TemplatesPanelProps {
  prefix: string;
  draft: StateSettings;
  saved: StateSettings;
  changes: number;
}

interface TemplateCardProps {
  template: TemplateEntry;
  mochiPrefix: string;
  savedStatus: TemplateStatus | null;
  draftKey: string;
}

const TemplateCard = ({ template, mochiPrefix, savedStatus, draftKey }: TemplateCardProps) => {
  const settings = template.settings;
  const swatch = settings.loaderColor === "state" ? stateColorOf(settings, "working") : loaderColorOf(settings.loaderColor).swatch;
  const isActive = savedStatus?.template.id === template.id && !savedStatus.isModified;
  const isBase = savedStatus?.template.id === template.id && savedStatus.isModified;
  const isInDraft = !isActive && configKey(settings) === draftKey;
  return (
    <div className={isActive ? "st-tpl is-active" : "st-tpl"} aria-current={isActive}>
      <div className="st-tpl-stage">
        <StudioMochi name={`${mochiPrefix}-working`} sizePx={TEMPLATE_MOCHI_PX} />
        <StudioLoader loaderId={settings.loader} stateKey="working" loaderColor={settings.loaderColor} isLarge fixedSwatch={swatch} />
        <span className="st-tpl-nodes">
          {STATE_KEYS.map((key) => (
            <i key={key} style={{ "--c": stateColorOf(settings, key) }} title={STATE_INFO[key]?.label}></i>
          ))}
        </span>
      </div>
      <div className="st-tpl-text">
        <b>{template.label}</b>
        {isActive ? <span className="st-tag is-on">Activa</span> : isBase ? <span className="st-tag">Base · modificada</span> : isInDraft ? <span className="st-tag">En la vista previa</span> : null}
        <small>{template.hint}</small>
      </div>
      <div className="st-tpl-foot">
        {template.isMine ? (
          <button type="button" className="st-btn is-ghost" data-st-template-del={template.id} aria-label={`Borrar ${template.label}`} onClick={() => deleteSavedTemplate(template.id)}>
            Borrar
          </button>
        ) : null}
        <button
          type="button"
          className={isInDraft ? "st-btn is-ghost" : "st-btn is-quiet"}
          data-st-template={template.id}
          disabled={isInDraft}
          onClick={() => loadStudioTemplate(template.id, loaderOptions().map((option) => option.id))}
        >
          {isInDraft ? "En uso" : "Usar"}
        </button>
      </div>
    </div>
  );
};

export const TemplatesPanel = ({ prefix, draft, saved, changes }: TemplatesPanelProps) => {
  const templates = allTemplates();
  const builtIn = templates.filter((template) => !template.isMine);
  const mine = templates.filter((template) => template.isMine);
  const cardPrefixes = templates.map((template, index) => (registerMochiStates(`${prefix}t${index}`, template.settings) ? `${prefix}t${index}` : prefix));
  const savedStatus = templateStatus(saved);
  const draftKey = configKey(draft);
  const card = (template: TemplateEntry, index: number) => <TemplateCard key={template.id} template={template} mochiPrefix={cardPrefixes[index] ?? prefix} savedStatus={savedStatus} draftKey={draftKey} />;
  return (
    <>
      <div className="st-sec-h">
        <h3>Plantillas</h3>
        <p>Un look completo de una vez: paleta, loaders, Mochi y el interruptor Unificar. «Usar» lo lleva a la vista previa; «Aplicar» lo guarda.</p>
      </div>
      <p className="st-tpl-now">
        Guardada: <b>{templateSummary(saved)}</b>
        {changes ? (
          <>
            {" · En la vista previa: "}
            <b>{templateSummary(draft)}</b>
          </>
        ) : null}
      </p>
      <div className="st-tpls">{builtIn.map((template, index) => card(template, index))}</div>
      <div className="st-mine">
        <div className="st-mine-head">
          <div>
            <div className="settings-label">Mis plantillas</div>
            <div className="settings-hint">{mine.length ? "Tus combinaciones guardadas. Úsalas o bórralas cuando quieras." : "Aún no guardas ninguna. Guarda lo que ves en la vista previa para volver a ello."}</div>
          </div>
          <button type="button" className="st-btn is-primary" data-st-save-template="" onClick={saveDraftAsTemplate}>
            <SaveIcon />
            Guardar como plantilla
          </button>
        </div>
        {mine.length ? (
          <div className="st-tpls" style={{ marginTop: "12px" }}>
            {mine.map((template, index) => card(template, builtIn.length + index))}
          </div>
        ) : null}
      </div>
    </>
  );
};
