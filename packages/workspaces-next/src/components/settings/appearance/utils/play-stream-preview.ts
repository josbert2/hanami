import { animateStreaming } from "@/components/thread/stream/animate-streaming";
import { streamAppearance } from "@/components/thread/stream/stream-appearance";
import { SECOND_MS, STREAM_CLASSIC_TAIL_CHARS, STREAM_PREVIEW_BLOCK_GAP_MS, STREAM_PREVIEW_START_DELAY_MS } from "../appearance-constants";

const paragraph = (text: string) => Object.assign(document.createElement("p"), { textContent: text });

// The legacy playStreamPreview: the sample enters on a fixed rhythm from a quarter second from now (sentence by sentence
// for "Bloques"), through the same word animation as the thread; "Clásico" just shows the tail it would grow from.
export const playStreamPreview = (preview: HTMLElement, text: string, workspaceColor: string | undefined) => {
  const appearance = streamAppearance();
  if (appearance.streamMotion === "classic") {
    const body = paragraph(text.slice(0, -STREAM_CLASSIC_TAIL_CHARS));
    body.append(Object.assign(document.createElement("span"), { className: "stream-tail", textContent: text.slice(-STREAM_CLASSIC_TAIL_CHARS) }));
    preview.replaceChildren(body);
    return;
  }
  const start = performance.now() + STREAM_PREVIEW_START_DELAY_MS;
  const isBlocks = appearance.streamMotion === "bloques";
  const blocks = isBlocks ? (text.match(/[^.!?]+[.!?]*/g) ?? [text]).map((sentence) => paragraph(sentence.trim())) : [paragraph(text)];
  preview.replaceChildren(...blocks);
  const gap = isBlocks ? STREAM_PREVIEW_BLOCK_GAP_MS : SECOND_MS / appearance.streamSpeed;
  const born = Array.from({ length: isBlocks ? blocks.length : text.length }, (_, index) => start + index * gap);
  animateStreaming(preview, { born, last: born.at(-1) ?? start }, appearance, workspaceColor);
};
