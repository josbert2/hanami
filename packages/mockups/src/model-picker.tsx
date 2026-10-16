import { useState } from "react";
import { useConfig } from "./api";
import { DEFAULT_EFFORT, EFFORT_KEY, EFFORT_LABELS, MODEL_KEY } from "./constants";
import { CheckIcon, ChevronIcon } from "./icons";
import { Popover, usePopover } from "./popover";
import type { AgentModel } from "./types";
import { handleRadioKeys } from "./utils/handle-radio-keys";
import { setPref, usePref } from "./prefs-store";

export interface ModelChoice {
  models: AgentModel[];
  efforts: string[];
  model: string | null;
  effort: string | null;
  setModel: (model: string) => void;
  setEffort: (effort: string) => void;
  isLoading: boolean;
  error: string | null;
}

interface ModelPickerProps {
  choice: ModelChoice;
  side?: "top" | "bottom";
  align?: "start" | "end";
}

const effortLabel = (effort: string) => EFFORT_LABELS[effort] ?? effort;

// The last model and effort picked, remembered in the app's preferences (SQLite); falls back to the first model and «high».
export const useModelChoice = (): ModelChoice => {
  const config = useConfig();
  const storedModel = usePref<string | null>(MODEL_KEY, null);
  const storedEffort = usePref<string | null>(EFFORT_KEY, null);
  const models = config.data?.models ?? [];
  const efforts = config.data?.efforts ?? [];
  const model = models.find((item) => item.id === storedModel)?.id ?? models[0]?.id ?? null;
  const effort = storedEffort && efforts.includes(storedEffort) ? storedEffort : efforts.includes(DEFAULT_EFFORT) ? DEFAULT_EFFORT : (efforts[0] ?? null);
  return {
    models,
    efforts,
    model,
    effort,
    setModel: (next) => setPref(MODEL_KEY, next),
    setEffort: (next) => setPref(EFFORT_KEY, next),
    isLoading: !config.data && !config.error,
    error: config.error,
  };
};

// «Opus 5.5 · Alto»: a dark pill that opens the model list and an effort meter of thin bars.
export const ModelPicker = ({ choice, side = "top", align = "start" }: ModelPickerProps) => {
  const control = usePopover();
  const modelLabel = choice.models.find((item) => item.id === choice.model)?.label ?? "Modelo";
  const effortIndex = choice.effort ? choice.efforts.indexOf(choice.effort) : -1;

  return (
    <>
      <button
        ref={control.triggerRef}
        type="button"
        className="model-pill"
        aria-haspopup="dialog"
        aria-expanded={control.isOpen}
        aria-controls={control.isOpen ? control.panelId : undefined}
        aria-label={`Modelo ${modelLabel}${choice.effort ? `, esfuerzo ${effortLabel(choice.effort)}` : ""}`}
        onClick={control.toggle}
      >
        <span>{modelLabel}</span>
        {choice.effort ? <span className="model-pill-effort">· {effortLabel(choice.effort)}</span> : null}
        <ChevronIcon />
      </button>
      <Popover control={control} label="Modelo y esfuerzo" side={side} align={align} className="popover-model">
        {choice.error ? (
          <p className="option-note" role="alert">
            No se pudo leer la configuración de Workspaces. Se usará el modelo por defecto.
          </p>
        ) : choice.isLoading ? (
          <div className="option-scroll" aria-busy="true">
            <span className="option-ghost" />
            <span className="option-ghost" />
          </div>
        ) : (
          <div className="model-panel">
            <p className="popover-heading eyebrow" id={`${control.panelId}-models`}>
              Modelo
            </p>
            <div role="radiogroup" aria-labelledby={`${control.panelId}-models`} className="model-list" onKeyDown={(event) => handleRadioKeys(event, choice.models.map((item) => item.id), choice.model, choice.setModel)}>
              {choice.models.map((item) => {
                const isChecked = item.id === choice.model;
                return (
                  <button key={item.id} type="button" role="radio" aria-checked={isChecked} tabIndex={isChecked ? 0 : -1} data-value={item.id} data-autofocus={isChecked ? "" : undefined} className="option" onClick={() => choice.setModel(item.id)}>
                    <span className="option-check" aria-hidden="true">
                      {isChecked ? <CheckIcon size={15} /> : null}
                    </span>
                    <span className="option-text">
                      <b>{item.label}</b>
                    </span>
                    <em className="option-meta">{item.id.replace(/^claude-/, "")}</em>
                  </button>
                );
              })}
            </div>
            {choice.efforts.length ? (
              <>
                <span className="divider" aria-hidden="true" />
                <div className="effort-head">
                  <span className="eyebrow" id={`${control.panelId}-effort`}>
                    Esfuerzo
                  </span>
                  <b>{choice.effort ? effortLabel(choice.effort) : "—"}</b>
                </div>
                <div
                  role="radiogroup"
                  aria-labelledby={`${control.panelId}-effort`}
                  className="effort-meter"
                  style={{ gridTemplateColumns: `repeat(${choice.efforts.length}, minmax(0, 1fr))` }}
                  onKeyDown={(event) => handleRadioKeys(event, choice.efforts, choice.effort, choice.setEffort)}
                >
                  {choice.efforts.map((effort, index) => (
                    <button
                      key={effort}
                      type="button"
                      role="radio"
                      aria-checked={effort === choice.effort}
                      aria-label={effortLabel(effort)}
                      title={effortLabel(effort)}
                      tabIndex={effort === choice.effort || (effortIndex < 0 && index === 0) ? 0 : -1}
                      data-value={effort}
                      data-filled={index <= effortIndex || undefined}
                      onClick={() => choice.setEffort(effort)}
                    />
                  ))}
                </div>
                <div className="effort-scale" aria-hidden="true">
                  <span>Rápido</span>
                  <span>Más a fondo</span>
                </div>
              </>
            ) : null}
          </div>
        )}
      </Popover>
    </>
  );
};
