import type { AgentationAnnotation } from "~web/utils/agentation-server";

interface RecordingSectionProps {
  annotation: AgentationAnnotation;
}

export const RecordingSection = ({ annotation }: RecordingSectionProps) => {
  const videoUrl = annotation.attributes?.grabacionUrl;
  const steps = annotation.attributes?.grabacionPasos;
  const captureUrl = annotation.attributes?.capturaUrl;
  if (captureUrl) {
    return (
      <a href={captureUrl} target="_blank" rel="noopener noreferrer" className="block">
        <img src={captureUrl} alt="Captura enviada" className="block w-full rounded" style={{ border: "1px solid #222" }} />
      </a>
    );
  }
  if (!videoUrl) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <video
        src={videoUrl}
        controls
        className="block w-full rounded bg-black"
        style={{ border: "1px solid #222" }}
      />
      {steps && (
        <pre
          className="box-border m-0 p-2 max-h-[140px] overflow-auto rounded bg-[#101010] text-[10.5px] leading-4 text-[#bbb] whitespace-pre-wrap break-words"
          style={{ border: "1px solid #1c1c1c" }}
        >
          {steps}
        </pre>
      )}
    </div>
  );
};
