import { STATE_INFO, STATE_NODE, STATE_SAMPLE_TITLE, STATE_SAMPLE_WHEN } from "./states-constants";

interface SampleRowProps {
  stateKey: string;
  isCurrent?: boolean;
}

// A sidebar session row in one state, as the preview and the Por estado table draw it.
export const SampleRow = ({ stateKey, isCurrent = false }: SampleRowProps) => (
  <span className={`st-row${isCurrent ? " is-current" : ""}${stateKey === "unread" ? " is-unread" : ""}`} data-k={stateKey}>
    <span className={`session-node ${STATE_NODE[stateKey] ?? ""}`} aria-hidden="true"></span>
    <b>{STATE_SAMPLE_TITLE[stateKey]}</b>
    <time>{STATE_SAMPLE_WHEN[stateKey]}</time>
    <small className={["unread", "idle"].includes(stateKey) ? "" : "is-act"}>{STATE_INFO[stateKey]?.sample}</small>
  </span>
);
