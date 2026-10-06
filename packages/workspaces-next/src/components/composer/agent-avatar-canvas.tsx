import { useEffect, useRef } from "react";
import { paintAgentAvatars } from "@legacy-ui/agent-avatar.js";
import { AGENT_AVATAR_RESOLUTION_PX, AGENT_AVATAR_SIZE_PX } from "./composer-constants";
import type { AgentAvatarSpec } from "./composer-types";

export const AgentAvatarCanvas = ({ avatar }: { avatar: AgentAvatarSpec }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spec = JSON.stringify(avatar);
  useEffect(() => {
    const parent = canvasRef.current?.parentElement;
    if (parent) paintAgentAvatars(parent);
  }, [spec]);
  return <canvas ref={canvasRef} data-agent-avatar={spec} width={AGENT_AVATAR_RESOLUTION_PX} height={AGENT_AVATAR_RESOLUTION_PX} style={{ width: AGENT_AVATAR_SIZE_PX, height: AGENT_AVATAR_SIZE_PX }} />;
};
