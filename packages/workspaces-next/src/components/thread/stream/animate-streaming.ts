import { SECOND_MS, STREAM_BACKLOG_MS, STREAM_BLOCK_GAP_MS, STREAM_CATCH_UP_DIVISOR, STREAM_CLOCK_DONE_MARGIN_MS, STREAM_DEFAULT_BLUR_PX, STREAM_FREEZE_MARGIN_MS, STREAM_SHIMMER_SPAN_VW, STREAM_SWEEP_MS } from "../thread-constants";
import type { StreamAppearance, StreamClock } from "../thread-types";
import { markdownHtml } from "../markdown/markdown-html";
import { freezeCandidates, liveFreeze } from "./stream-registry";
import { streamStops } from "./stream-stops";

const SKIPPED_WORD_HOSTS = ".source-chip, .url-pill, .url-pill-copy, .source-icon, .file-chip, .file-chip-copy, .local-file, .local-file-copy";
// A blank line before a block that can't belong to the one above: not a list item, quote, table, heading, rule or fence.
const SAFE_BREAK = /\n\n(?=[^\s>|*+\-\d#`_])/g;
// The lines render-markdown opens and closes code blocks on.
const FENCE_LINE = /^ {0,8}```/gm;
// A heading (or a bold line) may still get a line of description and a list under it, and become a checklist.
const HEADING_LINE = /^\s{0,3}#{1,4}\s|^\s*\*\*[^*]+?\*\*\s*:?\s*$/;
const CHECKLIST_INDEX = /data-checklist="(\d+)"/g;

const isInlineCode = (node: Element) => node.tagName === "CODE" && !node.closest("pre");
const isFrozen = (node: Node | null) => node instanceof HTMLElement && "frozen" in node.dataset;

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
      // Frozen blocks are skipped whole: nothing in them changes anymore, so walking them would only cost time.
      if (node instanceof HTMLElement && "frozen" in node.dataset) return NodeFilter.FILTER_REJECT;
      if (node instanceof Element) return isInlineCode(node) && !node.closest(`.live-word, ${SKIPPED_WORD_HOSTS}`) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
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
  const items: HTMLLIElement[] = [];
  for (let block = element.lastElementChild; block && !isFrozen(block); block = block.previousElementSibling) {
    if (block instanceof HTMLLIElement) items.push(block);
    items.push(...block.querySelectorAll<HTMLLIElement>("li"));
  }
  for (const item of items) {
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

const SETTLING_CLASSES = ["live-word", "live-code", "live-block"];
const settlingHosts = new WeakSet<HTMLElement>();

const countAnimations = (node: HTMLElement) =>
  getComputedStyle(node).animationName.split(",").filter((name) => name.trim() && name.trim() !== "none").length;

// A word keeps its animation class after it lands; hiding the thread (another tab) and showing it again restarts every
// CSS animation in it, so the whole answer would stream in again. Each word drops the class once its animations end.
const settleWhenDone = (element: HTMLElement) => {
  if (settlingHosts.has(element)) return;
  settlingHosts.add(element);
  element.addEventListener("animationend", (event) => {
    const node = event.target;
    if (!(node instanceof HTMLElement) || !SETTLING_CLASSES.some((name) => node.classList.contains(name))) return;
    const remaining = (node.dataset.animationsLeft ? Number(node.dataset.animationsLeft) : countAnimations(node)) - 1;
    if (remaining > 0) {
      node.dataset.animationsLeft = String(remaining);
      return;
    }
    node.classList.remove(...SETTLING_CLASSES);
    node.style.removeProperty("animation-delay");
    node.style.removeProperty("--stream-phase");
    delete node.dataset.animationsLeft;
  });
};

export const animateStreaming = (element: HTMLElement, clock: StreamClock, appearance: StreamAppearance, workspaceColor: string | undefined) => {
  if (appearance.streamMotion === "classic") return;
  settleWhenDone(element);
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

// The safe breaks after `from` (the end of the frozen part or of the last block found, itself a safe break outside any
// code block). Only the text after `from` is read, so the cost follows what hasn't frozen yet.
const safeBreaksAfter = (text: string, from: number) => {
  const breaks: number[] = [];
  let isFenced = false;
  FENCE_LINE.lastIndex = from;
  let fence = FENCE_LINE.exec(text);
  SAFE_BREAK.lastIndex = from;
  for (let found = SAFE_BREAK.exec(text); found; found = SAFE_BREAK.exec(text)) {
    while (fence && fence.index < found.index) {
      isFenced = !isFenced;
      fence = FENCE_LINE.exec(text);
    }
    if (isFenced || found.index <= from) continue;
    const lineStart = text.lastIndexOf("\n", found.index - 1) + 1;
    if (!HEADING_LINE.test(text.slice(lineStart, found.index))) breaks.push(found.index);
  }
  return breaks;
};

// Each piece is rendered on its own, so its checklists are numbered from 0: they move on to their place in the answer.
const shiftChecklists = (html: string, offset: number) => (offset ? html.replace(CHECKLIST_INDEX, (_match, index: string) => `data-checklist="${Number(index) + offset}"`) : html);
const checklistCount = (html: string) => html.match(CHECKLIST_INDEX)?.length ?? 0;

// Blocks parsed from HTML, marked as frozen; the whitespace between them is dropped, as the tail rebuild always did.
const frozenBlocks = (html: string) => {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const node of [...template.content.childNodes]) {
    if (node instanceof HTMLElement) node.dataset.frozen = "";
    else node.remove();
  }
  return template.content;
};

const dropLiveTail = (live: HTMLElement) => {
  while (live.lastChild && !isFrozen(live.lastChild)) live.lastChild.remove();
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

// Long answers: finished blocks stay as they are and only the rest is rebuilt each frame. A block freezes only once all
// its words finished animating, and only at a safe break, so the result matches rebuilding everything. Each block is
// rendered and counted once when it closes, and added to the element once when it freezes: the cost of a frame follows
// the text that hasn't frozen, never the whole answer.
// Returns false when the caller should do the full rebuild.
export const patchLiveAnswer = (live: HTMLElement, text: string, runId: string, clock: StreamClock, appearance: StreamAppearance, workspaceColor: string | undefined) => {
  if (["classic", "bloques"].includes(appearance.streamMotion)) return false;
  let frozen = liveFreeze.get(runId) ?? null;
  if (frozen && !text.startsWith(frozen.source)) {
    frozen = null;
    liveFreeze.delete(runId);
  }
  const frozenLength = frozen?.source.length ?? 0;
  let queue = freezeCandidates.get(runId);
  if (!queue || queue.source.length < frozenLength || !text.startsWith(queue.source) || (queue.pieces[0] && queue.pieces[0].end <= frozenLength)) {
    queue = { source: text.slice(0, frozenLength), pieces: [] };
    freezeCandidates.set(runId, queue);
  }
  // New blocks closed since the last frame.
  let start = queue.source.length;
  for (const end of safeBreaksAfter(text, start)) {
    const before = queue.pieces.at(-1) ?? { words: frozen?.words ?? 0, checklists: frozen?.checklists ?? 0 };
    const pieceHtml = markdownHtml(text.slice(start, end));
    queue.pieces.push({ end, html: shiftChecklists(pieceHtml, before.checklists), words: before.words + countLiveWords(pieceHtml, appearance), checklists: before.checklists + checklistCount(pieceHtml) });
    start = end;
  }
  queue.source = text.slice(0, start);
  // The leading blocks whose words have all settled freeze, in order.
  const now = performance.now();
  const fresh: string[] = [];
  while (queue.pieces[0]) {
    const piece = queue.pieces[0];
    const lastBorn = clock.born[piece.words - 1];
    if (!piece.words || lastBorn === undefined || now - lastBorn <= appearance.streamSettle + STREAM_FREEZE_MARGIN_MS) break;
    queue.pieces.shift();
    fresh.push(piece.html);
    frozen = { source: text.slice(0, piece.end), words: piece.words, html: (frozen?.html ?? "") + piece.html, checklists: piece.checklists };
  }
  if (!frozen) return false;
  if (fresh.length) liveFreeze.set(runId, frozen);
  const shownLength = live.dataset.frozenLength;
  if (shownLength !== String(frozen.source.length)) {
    // Usually the element already holds the part frozen until now: only the new blocks go in.
    if (fresh.length && frozenLength && shownLength === String(frozenLength)) {
      dropLiveTail(live);
      live.append(frozenBlocks(fresh.join("")));
    } else {
      live.replaceChildren(frozenBlocks(frozen.html));
    }
    live.dataset.frozenLength = String(frozen.source.length);
  }
  dropLiveTail(live);
  live.insertAdjacentHTML("beforeend", shiftChecklists(markdownHtml(text.slice(frozen.source.length)), frozen.checklists));
  if (!live.dataset.styled) {
    streamStyle(live, appearance, workspaceColor);
    live.dataset.styled = "1";
  }
  const wrapNow = performance.now();
  wrapLiveWords(live, appearance, clockBornAt(clock, appearance, wrapNow), wrapNow, frozen.words);
  return true;
};
