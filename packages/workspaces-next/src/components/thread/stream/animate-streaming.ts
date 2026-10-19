import { SECOND_MS, STREAM_BACKLOG_MS, STREAM_BLOCK_GAP_MS, STREAM_CATCH_UP_DIVISOR, STREAM_CLOCK_DONE_MARGIN_MS, STREAM_DEFAULT_BLUR_PX, STREAM_FREEZE_MARGIN_MS, STREAM_SHIMMER_SPAN_VW, STREAM_SWEEP_MS } from "../thread-constants";
import type { StreamAppearance, StreamClock } from "../thread-types";
import { markdownHtml } from "../markdown/markdown-html";
import { freezeCandidates, liveFreeze } from "./stream-registry";
import { streamStops } from "./stream-stops";

const SKIPPED_WORD_HOSTS = ".source-chip, .url-pill, .url-pill-copy, .source-icon, .file-chip, .local-file";
const SAFE_BREAK = /\n\n(?=[^\s>|*+\-\d#`])/g;

const isInlineCode = (node: Element) => node.tagName === "CODE" && !node.closest("pre");

const streamBlurPx = (appearance: StreamAppearance) => {
  const blur = Number(appearance.streamBlurPx) || (appearance.streamBlur === "on" ? STREAM_DEFAULT_BLUR_PX : 0);
  return appearance.streamUnit === "char" ? blur / 2 : blur;
};

export const isClockDone = (clock: StreamClock, appearance: StreamAppearance) => performance.now() > clock.last + appearance.streamSettle + STREAM_CLOCK_DONE_MARGIN_MS;

export const streamStyle = (element: HTMLElement, appearance: StreamAppearance, workspaceColor: string | undefined) => {
  const [firstStop, secondStop, thirdStop] = streamStops(appearance, workspaceColor);
  const settle = appearance.streamSettle;
  const properties: Record<string, string> = {
    "--stream-c1": firstStop,
    "--stream-c2": secondStop,
    "--stream-c3": thirdStop,
    "--stream-settle": `${settle}ms`,
    "--stream-blur": `${streamBlurPx(appearance)}px`,
    "--stream-move": `stream-move-${appearance.streamMotion}`,
    "--stream-sweeps": String(Math.ceil(settle / STREAM_SWEEP_MS)),
    "--stream-sweep": `${STREAM_SWEEP_MS}ms`,
    "--stream-k": String(appearance.streamIntensity),
    "--stream-slot": `${SECOND_MS / appearance.streamSpeed}ms`,
  };
  for (const [name, value] of Object.entries(properties)) element.style.setProperty(name, value);
  element.classList.toggle("stream-shimmer", appearance.streamMotion === "shimmer");
  element.classList.toggle("stream-has-dot", appearance.streamDot === "on");
};

// Wraps the words of an element's text in animated spans; bornAt(index) says when each word arrived.
const wrapLiveWords = (element: HTMLElement, appearance: StreamAppearance, bornAt: (index: number) => number, now: number, offset = 0) => {
  const settle = appearance.streamSettle;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      if (node instanceof Element) return isInlineCode(node) && !node.closest(`.live-word, ${SKIPPED_WORD_HOSTS}, [data-frozen]`) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      return node.parentElement?.closest(`pre, code, .live-word, ${SKIPPED_WORD_HOSTS}, [data-frozen]`) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes: Node[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let wordIndex = offset;
  for (const node of nodes) {
    if (node instanceof HTMLElement) {
      const age = now - bornAt(wordIndex);
      wordIndex += 1;
      if (age < settle) {
        node.classList.add("live-word", "live-code");
        node.style.animationDelay = `${-age}ms, ${-age}ms`;
      }
      continue;
    }
    if (!(node instanceof Text)) continue;
    const parts = (node.textContent ?? "").split(/(\s+)/);
    if (parts.every((part) => !part.trim())) continue;
    const fragment = document.createDocumentFragment();
    for (const part of parts) {
      if (!part) continue;
      if (!part.trim()) {
        fragment.append(part);
        continue;
      }
      const pieces = appearance.streamUnit === "char" ? [...part] : [part];
      const letterBox = pieces.length > 1 ? Object.assign(document.createElement("span"), { className: "live-letters" }) : null;
      for (const piece of pieces) {
        const age = now - bornAt(wordIndex);
        wordIndex += 1;
        if (age >= settle) {
          (letterBox ?? fragment).append(piece);
          continue;
        }
        const word = document.createElement("span");
        word.className = "live-word";
        word.textContent = piece;
        word.style.animationDelay = `${-age}ms, ${-age}ms`;
        if (appearance.streamMotion === "shimmer") word.style.setProperty("--stream-phase", `${(-((now - age) % STREAM_SWEEP_MS) / STREAM_SWEEP_MS) * STREAM_SHIMMER_SPAN_VW}vw`);
        (letterBox ?? fragment).append(word);
      }
      if (letterBox) fragment.append(letterBox);
    }
    node.replaceWith(fragment);
  }
  holdListMarkers(element);
};

// A list item's bullet or number waits for its first word (styles.css, li.live-li), so the markers of items whose text
// hasn't arrived yet don't show up as an empty list ahead of the answer.
const holdListMarkers = (element: HTMLElement) => {
  for (const item of element.querySelectorAll<HTMLLIElement>("li:not([data-frozen] li)")) {
    const firstWord = item.querySelector<HTMLElement>(".live-word");
    item.classList.toggle("live-li-empty", !firstWord && !item.textContent?.trim());
    item.classList.toggle("live-li", Boolean(firstWord));
    if (firstWord) item.style.setProperty("--marker-delay", firstWord.style.animationDelay.split(",")[0] ?? "0ms");
  }
};

// "Bloques": no word animation; each new paragraph, list or code block fades in once, on its turn.
const fadeLiveBlocks = (element: HTMLElement, appearance: StreamAppearance, bornAt: (index: number) => number, now: number) => {
  [...element.children].forEach((block, index) => {
    if (!(block instanceof HTMLElement) || block.matches(".message-meta")) return;
    const age = now - bornAt(index);
    if (age >= appearance.streamSettle) return;
    block.classList.add("live-block");
    block.style.animationDelay = `${-age}ms`;
  });
};

// A steady rhythm; when a big chunk lands and the queue grows, it catches up faster instead of lagging.
const clockBornAt = (clock: StreamClock, appearance: StreamAppearance, now: number) => (index: number) => {
  const known = clock.born[index];
  if (known !== undefined) return known;
  const slot = SECOND_MS / appearance.streamSpeed;
  const backlog = clock.last - now;
  const next = Math.max(now, clock.last + (backlog > STREAM_BACKLOG_MS ? slot / STREAM_CATCH_UP_DIVISOR : slot));
  clock.born[index] = next;
  clock.last = next;
  return next;
};

export const animateStreaming = (element: HTMLElement, clock: StreamClock, appearance: StreamAppearance, workspaceColor: string | undefined) => {
  if (appearance.streamMotion === "classic") return;
  const now = performance.now();
  streamStyle(element, appearance, workspaceColor);
  if (appearance.streamMotion === "bloques") {
    fadeLiveBlocks(
      element,
      appearance,
      (index) => {
        const known = clock.born[index];
        if (known !== undefined) return known;
        clock.last = Math.max(now, clock.last + STREAM_BLOCK_GAP_MS);
        clock.born[index] = clock.last;
        return clock.last;
      },
      now,
    );
    return;
  }
  wrapLiveWords(element, appearance, clockBornAt(clock, appearance, now), now);
};

const freezablePrefix = (text: string) => {
  let best = "";
  for (const match of text.matchAll(SAFE_BREAK)) {
    const prefix = text.slice(0, match.index);
    if ((prefix.match(/```/g) ?? []).length % 2 === 0) best = prefix;
  }
  return best;
};

// Counts words exactly as wrapLiveWords numbers them, so the tail keeps its place on the clock.
const countLiveWords = (html: string, appearance: StreamAppearance) => {
  const box = document.createElement("div");
  box.innerHTML = html;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      if (node instanceof Element) return isInlineCode(node) && !node.closest(SKIPPED_WORD_HOSTS) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      return node.parentElement?.closest(`pre, code, ${SKIPPED_WORD_HOSTS}`) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  let count = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node instanceof Element) {
      count += 1;
      continue;
    }
    for (const part of (node.textContent ?? "").split(/(\s+)/)) {
      if (!part.trim()) continue;
      count += appearance.streamUnit === "char" ? [...part].length : 1;
    }
  }
  return count;
};

// Long answers: finished paragraphs stay as they are and only the rest is rebuilt each frame. A part freezes only once
// all its words finished animating, and only at a safe break, so the result matches rebuilding everything.
// Returns false when the caller should do the full rebuild.
export const patchLiveAnswer = (live: HTMLElement, text: string, runId: string, clock: StreamClock, appearance: StreamAppearance, workspaceColor: string | undefined) => {
  if (["classic", "bloques"].includes(appearance.streamMotion)) return false;
  let frozen = liveFreeze.get(runId) ?? null;
  if (frozen && !text.startsWith(frozen.source)) frozen = null;
  const candidate = freezablePrefix(text);
  if (candidate.length > (frozen?.source.length ?? 0)) {
    let pending = freezeCandidates.get(runId);
    if (pending?.source !== candidate) {
      const html = markdownHtml(candidate);
      pending = { source: candidate, words: countLiveWords(html, appearance), html };
      freezeCandidates.set(runId, pending);
    }
    const lastBorn = clock.born[pending.words - 1];
    if (pending.words && lastBorn !== undefined && performance.now() - lastBorn > appearance.streamSettle + STREAM_FREEZE_MARGIN_MS) {
      frozen = pending;
      liveFreeze.set(runId, frozen);
    }
  }
  if (!frozen) return false;
  if (live.dataset.frozenLength !== String(frozen.source.length)) {
    live.innerHTML = frozen.html;
    for (const child of live.children) if (child instanceof HTMLElement) child.dataset.frozen = "";
    live.dataset.frozenLength = String(frozen.source.length);
  }
  for (const child of [...live.childNodes]) if (!(child instanceof HTMLElement && "frozen" in child.dataset)) child.remove();
  live.insertAdjacentHTML("beforeend", markdownHtml(text.slice(frozen.source.length)));
  if (!live.dataset.styled) {
    streamStyle(live, appearance, workspaceColor);
    live.dataset.styled = "1";
  }
  const now = performance.now();
  wrapLiveWords(live, appearance, clockBornAt(clock, appearance, now), now, frozen.words);
  return true;
};
