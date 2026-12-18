import { useQuery } from "@tanstack/react-query";
import { type CSSProperties, useState } from "react";
import { WfIcon } from "@/components/views/workflows/workflow-icons";
import { hueOf, workflowsQuery } from "@/components/views/workflows/workflows-api";
import "./workflow-step-divider.css";

// El mensaje que el workflow le manda a Claude en cada paso (workflows.mjs, stepPrompt). No lo escribiste tú,
// así que en el hilo no es una burbuja tuya: es un separador fino, y la instrucción se abre si la quieres ver.
export const WORKFLOW_STEP = /^Workflow «(.+?)» · paso (\d+) de (\d+): (.+)$/m;

export const WorkflowStepDivider = ({ match, text }: { match: RegExpExecArray; text: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [, name = "", step = "", total = "", label = ""] = match;
  const icon = useQuery(workflowsQuery).data?.find((workflow) => workflow.name === name)?.icon ?? "flow";
  const instruction = text.slice(match.index + match[0].length).trim();
  return (
    <div className="wf-divider" style={{ "--hue": hueOf(icon) } as CSSProperties}>
      <button type="button" className="wf-divider-row" aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
        <span className="wf-divider-glyph">
          <WfIcon name={icon} size={12} />
        </span>
        <span className="wf-divider-name">{name}</span>
        <span className="wf-divider-count">
          Paso {step} de {total}
        </span>
        <b className="wf-divider-label">{label}</b>
        <span className="wf-divider-chev" aria-hidden="true">
          ›
        </span>
      </button>
      {isOpen ? <pre className="wf-divider-body">{instruction}</pre> : null}
    </div>
  );
};
