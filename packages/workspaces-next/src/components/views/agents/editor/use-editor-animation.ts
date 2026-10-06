import { AVATAR_SIZE, EMOTIONS, drawAgentAvatar, outlineOf } from "@legacy-ui/agent-avatar.js";
import { type RefObject, useEffect, useRef } from "react";
import {
  BLINK_GAP_MIN_MS,
  BLINK_GAP_RANDOM_MS,
  BLINK_MS,
  BREATHE_AMPLITUDE,
  BREATHE_PERIOD_MS,
  EDITOR_AVATAR_CENTER,
  EDITOR_AVATAR_SCALE,
  EDITOR_PIXEL_RATIO,
  FACE_SWAP_S,
  FIRST_BLINK_MS,
  FLOAT_AMPLITUDE_PX,
  FLOAT_PERIOD_MS,
  LOOK_EASE_PER_S,
  LOOK_MAX_X,
  LOOK_MAX_Y,
  LOOK_REACH_PX,
  MAX_FRAME_S,
  MIN_BLINK,
  MIN_SQUEEZE,
  MORPH_S,
  RING_DECAY_PER_S,
  RING_IMPULSE_DEG_PER_S,
  RING_RADIUS_PX,
  RING_SPIN_DEG_PER_S,
  RING_START_DEG,
} from "../agents-constants";
import type { AgentAvatar } from "../agents-types";
import { easeInOutCubic } from "../utils/ease-in-out-cubic";

type Outline = [number, number][];

interface Morph {
  from: Outline;
  to: Outline;
  progress: number;
  current?: Outline;
}

interface FaceSwap {
  from: string;
  to: string;
  progress: number;
}

interface EditorMotion {
  spin: number;
  spinVelocity: number;
  morph: Morph | null;
  face: FaceSwap;
  look: { x: number; y: number; targetX: number; targetY: number };
  blinkAt: number;
  last: number;
}

interface EditorAnimationRefs {
  avatarRef: RefObject<HTMLCanvasElement | null>;
  ringRef: RefObject<HTMLDivElement | null>;
}

// The spinning emotion ring, the morphing avatar, blinking and eyes that follow the pointer — one frame loop.
export const useEditorAnimation = (
  avatar: AgentAvatar,
  { avatarRef, ringRef }: EditorAnimationRefs,
) => {
  const avatarNow = useRef(avatar);
  avatarNow.current = avatar;
  const motion = useRef<EditorMotion>({
    spin: RING_START_DEG,
    spinVelocity: 0,
    morph: null,
    face: { from: avatar.emotion, to: avatar.emotion, progress: 1 },
    look: { x: 0, y: 0, targetX: 0, targetY: 0 },
    blinkAt: performance.now() + FIRST_BLINK_MS,
    last: performance.now(),
  });

  useEffect(() => {
    let frame = 0;
    const animate = (now: number) => {
      const canvas = avatarRef.current;
      const ring = ringRef.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !ring || !context) return;
      const state = motion.current;
      const current = avatarNow.current;
      const elapsed = Math.min(MAX_FRAME_S, (now - state.last) / 1000);
      state.last = now;
      state.spin = (state.spin + (RING_SPIN_DEG_PER_S + state.spinVelocity) * elapsed) % 360;
      state.spinVelocity *= Math.pow(RING_DECAY_PER_S, elapsed);
      ring.style.transform = `rotate(${state.spin}deg)`;
      for (const slot of ring.children) {
        if (!(slot instanceof HTMLElement)) continue;
        const angle = (Number(slot.dataset.index) * 360) / EMOTIONS.length;
        slot.style.transform = `rotate(${angle}deg) translateY(-${RING_RADIUS_PX}px)`;
        if (slot.firstElementChild instanceof HTMLElement)
          slot.firstElementChild.style.transform = `rotate(${-(angle + state.spin)}deg)`;
      }
      let outline = outlineOf(current.shape);
      const morph = state.morph;
      if (morph) {
        morph.progress = Math.min(1, morph.progress + elapsed / MORPH_S);
        const eased = easeInOutCubic(morph.progress);
        outline = morph.to.map((point, index): [number, number] => {
          const from = morph.from[index] ?? point;
          return [from[0] + (point[0] - from[0]) * eased, from[1] + (point[1] - from[1]) * eased];
        });
        morph.current = outline;
        if (morph.progress >= 1) state.morph = null;
      }
      state.face.progress = Math.min(1, state.face.progress + elapsed / FACE_SWAP_S);
      const face = state.face.progress < 0.5 ? state.face.from : state.face.to;
      const squeeze =
        state.face.progress < 1
          ? Math.max(MIN_SQUEEZE, Math.abs(1 - 2 * easeInOutCubic(state.face.progress)))
          : 1;
      let blink = 1;
      if (now > state.blinkAt) {
        const blinkProgress = (now - state.blinkAt) / BLINK_MS;
        blink = blinkProgress < 1 ? Math.max(MIN_BLINK, Math.abs(1 - 2 * blinkProgress)) : 1;
        if (blinkProgress >= 1)
          state.blinkAt = now + BLINK_GAP_MIN_MS + Math.random() * BLINK_GAP_RANDOM_MS;
      }
      state.look.x += (state.look.targetX - state.look.x) * Math.min(1, elapsed * LOOK_EASE_PER_S);
      state.look.y += (state.look.targetY - state.look.y) * Math.min(1, elapsed * LOOK_EASE_PER_S);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      const float = Math.sin(now / FLOAT_PERIOD_MS) * FLOAT_AMPLITUDE_PX;
      const breathe = 1 + Math.sin(now / BREATHE_PERIOD_MS) * BREATHE_AMPLITUDE;
      context.setTransform(EDITOR_PIXEL_RATIO, 0, 0, EDITOR_PIXEL_RATIO, 0, 0);
      context.translate(EDITOR_AVATAR_CENTER, EDITOR_AVATAR_CENTER + float);
      context.scale(breathe * EDITOR_AVATAR_SCALE, breathe * EDITOR_AVATAR_SCALE);
      context.translate(-EDITOR_AVATAR_CENTER, -EDITOR_AVATAR_CENTER);
      drawAgentAvatar(context, AVATAR_SIZE, current, {
        outline,
        blink,
        face,
        squeeze,
        lookX: state.look.x,
        lookY: state.look.y,
      });
      frame = requestAnimationFrame(animate);
    };
    motion.current.last = performance.now();
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [avatarRef, ringRef]);

  useEffect(() => {
    const follow = (event: PointerEvent) => {
      const canvas = avatarRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const deltaX = event.clientX - (rect.left + rect.width / 2);
      const deltaY = event.clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(deltaX, deltaY) || 1;
      const reach = Math.min(1, distance / LOOK_REACH_PX);
      motion.current.look.targetX = (deltaX / distance) * reach * LOOK_MAX_X;
      motion.current.look.targetY = (deltaY / distance) * reach * LOOK_MAX_Y;
    };
    document.addEventListener("pointermove", follow);
    return () => document.removeEventListener("pointermove", follow);
  }, [avatarRef]);

  return {
    changeFace: (from: string, to: string) => {
      motion.current.face = { from, to, progress: 0 };
      motion.current.spinVelocity += RING_IMPULSE_DEG_PER_S;
    },
    morphTo: (fromShape: string, toShape: string) => {
      motion.current.morph = {
        from: motion.current.morph?.current ?? outlineOf(fromShape),
        to: outlineOf(toShape),
        progress: 0,
      };
    },
  };
};
