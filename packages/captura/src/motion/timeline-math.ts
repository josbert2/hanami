import type { TimelineSegment } from "@/types";

export const segmentOutputDuration = (segment: TimelineSegment) => (segment.sourceEndMs - segment.sourceStartMs) / segment.speed;

export const outputDuration = (segments: TimelineSegment[]) => segments.reduce((total, segment) => total + segmentOutputDuration(segment), 0);

export const segmentOutputStarts = (segments: TimelineSegment[]) => {
  let elapsed = 0;
  return segments.map((segment) => {
    const start = elapsed;
    elapsed += segmentOutputDuration(segment);
    return start;
  });
};

export const outputToSource = (segments: TimelineSegment[], outputMs: number) => {
  const starts = segmentOutputStarts(segments);
  for (let segmentIndex = 0; segmentIndex < segments.length; segmentIndex++) {
    const segment = segments[segmentIndex];
    const isLast = segmentIndex === segments.length - 1;
    if (outputMs < starts[segmentIndex] + segmentOutputDuration(segment) || isLast) {
      const sourceMs = segment.sourceStartMs + Math.max(0, outputMs - starts[segmentIndex]) * segment.speed;
      return { sourceMs: Math.min(sourceMs, segment.sourceEndMs), segmentIndex };
    }
  }
  return { sourceMs: 0, segmentIndex: 0 };
};

export const sourceToOutput = (segments: TimelineSegment[], sourceMs: number) => {
  const starts = segmentOutputStarts(segments);
  const segmentIndex = segments.findIndex((segment) => sourceMs >= segment.sourceStartMs && sourceMs <= segment.sourceEndMs);
  if (segmentIndex === -1) return null;
  const segment = segments[segmentIndex];
  return starts[segmentIndex] + (sourceMs - segment.sourceStartMs) / segment.speed;
};

export const clampedSourceToOutput = (segments: TimelineSegment[], sourceMs: number) => {
  const exact = sourceToOutput(segments, sourceMs);
  if (exact !== null) return exact;
  const starts = segmentOutputStarts(segments);
  const nextIndex = segments.findIndex((segment) => segment.sourceStartMs > sourceMs);
  if (nextIndex === -1) return outputDuration(segments);
  return starts[nextIndex];
};
