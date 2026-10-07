import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { relativeTime } from "@/utils/relative-time";
import { streamAppearance } from "./stream/stream-appearance";
import { streamStops } from "./stream/stream-stops";
import {
  ANCHOR_OFFSET_PX,
  MINIMAP_BOTTOM_SLACK_PX,
  MINIMAP_CARD_BOTTOM_PX,
  MINIMAP_CARD_REPLY_CHARS,
  MINIMAP_CARD_TEXT_CHARS,
  MINIMAP_CARD_TOP_PX,
  MINIMAP_LABEL_CHARS,
  MINIMAP_POINT_RANGE_PX,
  TICK_BASE_PX,
  TICK_FADE_BASE,
  TICK_PEAK_PX,
  TICK_STEP_PX,
  TICK_TINT_PERCENT,
} from "./thread-constants";

interface MinimapTick {
  label: string;
  state: "" | "is-current" | "is-visible";
}

interface MinimapCard {
  index: number;
  text: string;
  reply: string;
  at: number | null;
  top: number;
}

interface ThreadMinimapProps {
  containerRef: RefObject<HTMLDivElement | null>;
  threadRef: RefObject<HTMLElement | null>;
  renderVersion: unknown;
  isEmpty: boolean;
  workspaceColor: string | undefined;
  olderCount: number;
  timeOfMessage: (userItemId: string) => number | null;
  onJump: () => void;
}

// The rail is measured on every scroll frame (the thread gliding to its end while Claude writes, too): unchanged ticks
// keep the previous array, so the rail doesn't re-render.
const sameTicks = (next: MinimapTick[]) => (current: MinimapTick[]) =>
  current.length === next.length && current.every((tick, index) => tick.label === next[index]?.label && tick.state === next[index]?.state) ? current : next;

const userMessagesOf = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>(".message-user")];

const replyAfter = (message: Element) => {
  for (let node = message.nextElementSibling; node; node = node.nextElementSibling) {
    if (node.classList.contains("message-user")) return "";
    if (node.classList.contains("message-assistant")) {
      const copy = node.cloneNode(true);
      if (!(copy instanceof Element)) return "";
      copy.querySelectorAll(".message-meta, button").forEach((extra) => extra.remove());
      return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
    }
  }
  return "";
};

// A thin rail beside the thread with a tick per message of yours: the one you are reading lights up, the ticks grow
// like the macOS dock under the pointer, and a card shows what you asked and how Claude answered.
export const ThreadMinimap = ({ containerRef, threadRef, renderVersion, isEmpty, workspaceColor, olderCount, timeOfMessage, onJump }: ThreadMinimapProps) => {
  const [ticks, setTicks] = useState<MinimapTick[]>([]);
  const [card, setCard] = useState<MinimapCard | null>(null);
  const [isCardOn, setIsCardOn] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);
  const magnetYRef = useRef<number | null>(null);
  const cacheRef = useRef<{ height: number; count: number; first: Element | null; offsets: number[]; labels: string[] }>({ height: 0, count: 0, first: null, offsets: [], labels: [] });
  const isEmptyRef = useRef(isEmpty);
  useLayoutEffect(() => {
    isEmptyRef.current = isEmpty;
  });

  const measure = useCallback(() => {
    frameRef.current = 0;
    const container = containerRef.current;
    if (!container) return;
    const messages = userMessagesOf(container);
    const height = container.scrollHeight;
    if (messages.length < 2 || height <= container.clientHeight + 1 || isEmptyRef.current) return setTicks(sameTicks([]));
    const cache = cacheRef.current;
    const top = container.scrollTop;
    // Measured once per thread shape (height and message count), not on every scroll frame.
    if (cache.height !== height || cache.count !== messages.length || cache.first !== messages[0]) {
      const base = container.getBoundingClientRect().top - container.scrollTop;
      cache.offsets = messages.map((message) => message.getBoundingClientRect().top - base);
      cache.labels = messages.map((message) => (message.querySelector(".message-user-text")?.textContent ?? "").trim().slice(0, MINIMAP_LABEL_CHARS));
      Object.assign(cache, { height, count: messages.length, first: messages[0] ?? null });
    }
    let current = 0;
    cache.offsets.forEach((offset, index) => {
      if (offset <= top + container.clientHeight / 2) current = index;
    });
    if (top + container.clientHeight >= container.scrollHeight - MINIMAP_BOTTOM_SLACK_PX) current = messages.length - 1;
    setTicks(
      sameTicks(
        messages.map((_, index) => {
          const offset = cache.offsets[index] ?? 0;
          const isOnScreen = offset >= top && offset <= top + container.clientHeight;
          return { label: cache.labels[index] ?? "", state: index === current ? "is-current" : isOnScreen ? "is-visible" : "" };
        }),
      ),
    );
  }, [containerRef]);
  const scheduleMeasure = useCallback(() => {
    if (!frameRef.current) frameRef.current = requestAnimationFrame(measure);
  }, [measure]);

  useEffect(() => {
    scheduleMeasure();
  }, [renderVersion, isEmpty, scheduleMeasure]);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.addEventListener("scroll", scheduleMeasure, { passive: true });
    return () => {
      container.removeEventListener("scroll", scheduleMeasure);
      cancelAnimationFrame(frameRef.current);
    };
  }, [containerRef, scheduleMeasure]);

  const showCard = (tick: HTMLElement | null) => {
    const container = containerRef.current;
    const thread = threadRef.current;
    if (!tick || !container || !thread) {
      setIsCardOn(false);
      return;
    }
    const index = Number(tick.dataset.minimapIndex);
    const message = userMessagesOf(container)[index];
    if (!message) return;
    const threadRect = thread.getBoundingClientRect();
    const tickRect = tick.getBoundingClientRect();
    const cardHeight = cardRef.current?.offsetHeight ?? 0;
    const top = Math.max(threadRect.top + MINIMAP_CARD_TOP_PX, Math.min(threadRect.bottom - cardHeight - MINIMAP_CARD_BOTTOM_PX, tickRect.top + tickRect.height / 2 - cardHeight / 2));
    setCard((current) =>
      current?.index === index
        ? { ...current, top: top - threadRect.top }
        : { index, text: (message.querySelector(".message-user-text")?.textContent ?? "").trim(), reply: replyAfter(message), at: timeOfMessage(message.dataset.userId ?? ""), top: top - threadRect.top },
    );
    requestAnimationFrame(() => setIsCardOn(true));
  };

  const applyMagnet = () => {
    const nav = navRef.current;
    if (!nav) return;
    const tickElements = [...nav.querySelectorAll<HTMLElement>(".minimap-tick")];
    const magnetY = magnetYRef.current;
    let pointed = -1;
    let nearestDistance = Infinity;
    if (magnetY !== null) {
      tickElements.forEach((tick, index) => {
        const rect = tick.getBoundingClientRect();
        const distance = Math.abs(rect.top + rect.height / 2 - magnetY);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          pointed = index;
        }
      });
      if (nearestDistance >= MINIMAP_POINT_RANGE_PX) pointed = -1;
    }
    const isReduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    tickElements.forEach((tick, index) => {
      const steps = pointed === -1 ? Infinity : Math.abs(index - pointed);
      const width = Math.max(TICK_BASE_PX, TICK_PEAK_PX - TICK_STEP_PX * steps);
      const isGrown = width > TICK_BASE_PX;
      tick.classList.toggle("is-pointed", steps === 0);
      tick.style.transform = isGrown && !isReduced ? `scaleX(${width / TICK_BASE_PX})` : "";
      const lift = isGrown ? (width - TICK_BASE_PX) / (TICK_PEAK_PX - TICK_BASE_PX) : 0;
      tick.style.opacity = steps === 0 ? "" : isGrown ? String(TICK_FADE_BASE + lift * TICK_FADE_BASE) : "";
      tick.style.background = steps === 0 || !isGrown ? "" : `color-mix(in oklch, var(--stream-c3) ${Math.round(lift * TICK_TINT_PERCENT)}%, var(--dim))`;
    });
    showCard(pointed === -1 ? null : (tickElements[pointed] ?? null));
    nav.classList.toggle("is-magnet", magnetY !== null);
  };

  const [firstStop, secondStop, thirdStop] = streamStops(streamAppearance(), workspaceColor);
  const total = ticks.length;
  return (
    <>
      <nav
        className="thread-minimap"
        aria-label="Tus mensajes en esta sesión"
        hidden={!ticks.length}
        ref={navRef}
        style={{ "--stream-c1": firstStop, "--stream-c2": secondStop, "--stream-c3": thirdStop }}
        onPointerMove={(event) => {
          magnetYRef.current = event.clientY;
          applyMagnet();
        }}
        onPointerLeave={() => {
          magnetYRef.current = null;
          applyMagnet();
        }}
        onClick={(event) => {
          const tick = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-minimap-index]") : null;
          const container = containerRef.current;
          const message = tick && container ? userMessagesOf(container)[Number(tick.dataset.minimapIndex)] : undefined;
          if (!container || !message) return;
          onJump();
          container.style.scrollBehavior = "smooth";
          container.scrollTop = message.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - ANCHOR_OFFSET_PX;
        }}
      >
        {ticks.map((tick, index) => (
          <button key={index} type="button" className={`minimap-tick${tick.state ? ` ${tick.state}` : ""}`} data-minimap-index={index} aria-label={tick.label} />
        ))}
      </nav>
      <div className={`minimap-card${isCardOn ? " is-on" : ""}`} role="tooltip" hidden={!card} ref={cardRef} style={card ? { top: `${card.top}px` } : undefined}>
        {card ? (
          <>
            <div className="minimap-card-head">
              <span className="minimap-card-num">
                {(olderCount + card.index + 1).toLocaleString("es")} de {(olderCount + total).toLocaleString("es")}
              </span>
              {card.at ? (
                <span>
                  {new Date(card.at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })} · {relativeTime(card.at, Date.now())}
                </span>
              ) : null}
            </div>
            <p className="minimap-card-text">{card.text.slice(0, MINIMAP_CARD_TEXT_CHARS) || <i>Imagen o adjunto</i>}</p>
            {card.reply ? (
              <p className="minimap-card-reply">
                <b>Claude</b> {card.reply.slice(0, MINIMAP_CARD_REPLY_CHARS)}
              </p>
            ) : null}
            <div className="minimap-card-foot">Clic para ir</div>
          </>
        ) : null}
      </div>
    </>
  );
};
