import { useEffect, useRef } from "react";
import { paintAgentAvatars } from "@legacy-ui/agent-avatar.js";
import { AVATAR_RESOLUTION_SCALE, KEEPER } from "./board-constants";

const KEEPER_SPEC = JSON.stringify(KEEPER.avatar);

export const KeeperAvatar = ({ sizePx, className }: { sizePx: number; className?: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const parent = canvasRef.current?.parentElement;
    if (parent) paintAgentAvatars(parent);
  }, []);
  return (
    <canvas
      ref={canvasRef}
      data-agent-avatar={KEEPER_SPEC}
      width={sizePx * AVATAR_RESOLUTION_SCALE}
      height={sizePx * AVATAR_RESOLUTION_SCALE}
      style={{ width: `${sizePx}px`, height: `${sizePx}px` }}
      className={className}
    />
  );
};
