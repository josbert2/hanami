import { MOCHI_ANIMS } from "../states-constants";

export const animLabel = (anim: string) => MOCHI_ANIMS.find(([id]) => id === anim)?.[1] ?? anim;
