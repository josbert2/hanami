import { paintAgentAvatars } from "@legacy-ui/agent-avatar.js";
import { useLayoutEffect, useRef } from "react";
import type { AgentAvatar } from "./thread-types";

interface AgentAvatarCanvasProps {
  avatar: AgentAvatar;
  sizePx: number;
  className?: string;
  title?: string;
  hasInlineSize?: boolean;
}

// The legacy agent avatars (agent-avatar.js) paint every canvas[data-agent-avatar] they are handed.
export const AgentAvatarCanvas = ({ avatar, sizePx, className, title, hasInlineSize = true }: AgentAvatarCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const avatarJson = JSON.stringify(avatar);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (canvas?.parentElement) paintAgentAvatars(canvas.parentElement);
  }, [avatarJson]);
  return (
    <canvas
      ref={canvasRef}
      className={className}
      data-agent-avatar={avatarJson}
      width={hasInlineSize ? sizePx * 2 : sizePx}
      height={hasInlineSize ? sizePx * 2 : sizePx}
      style={hasInlineSize ? { width: sizePx, height: sizePx } : undefined}
      title={title}
    />
  );
};
