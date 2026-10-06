import { paintAgentAvatars } from "@legacy-ui/agent-avatar.js";
import { useLayoutEffect, useRef } from "react";
import { EDITOR_PIXEL_RATIO } from "./agents-constants";
import type { AgentAvatar } from "./agents-types";

interface AvatarCanvasProps {
  avatar: AgentAvatar;
  sizePx: number;
  className?: string;
}

export const AvatarCanvas = ({ avatar, sizePx, className }: AvatarCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const avatarJson = JSON.stringify(avatar);
  useLayoutEffect(() => {
    const parent = canvasRef.current?.parentElement;
    if (parent) paintAgentAvatars(parent);
  }, [avatarJson]);
  return (
    <canvas
      ref={canvasRef}
      data-agent-avatar={avatarJson}
      width={sizePx * EDITOR_PIXEL_RATIO}
      height={sizePx * EDITOR_PIXEL_RATIO}
      style={{ width: sizePx, height: sizePx }}
      className={className}
    />
  );
};
