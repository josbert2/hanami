declare module "@legacy-ui/agent-avatar.js" {
  export const paintAgentAvatars: (root?: ParentNode) => void;
  export const AVATAR_SIZE: number;
  export const EMOTIONS: string[];
  export const EMOTION_LABELS: Record<string, string>;
  export const SHAPES: string[];
  export const SHAPE_LABELS: Record<string, string>;
  export const GEMS: [string, number[], number[]][];
  export const GEM_NAMES: Record<string, string>;
  export const drawFace: (context: CanvasRenderingContext2D, emotion: string, size: number) => void;
  export const outlineOf: (shape: string) => [number, number][];
  export const drawAgentAvatar: (
    context: CanvasRenderingContext2D,
    size: number,
    avatar: { shape: string; emotion: string; color: string },
    options?: {
      outline?: [number, number][];
      blink?: number;
      face?: string;
      squeeze?: number;
      lookX?: number;
      lookY?: number;
    },
  ) => void;
}
