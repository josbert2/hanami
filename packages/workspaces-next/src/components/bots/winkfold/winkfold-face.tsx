import { type ReactNode, Suspense, lazy } from "react";
import { BOT_DEFAULT_COLOR, botImage, type Bot } from "../bots-query";
import { isWinkfoldMascot, parseWinkfoldMascot, winkfoldProps } from "./winkfold-mascot";

// The library (all 118 faces) loads only when a bot shows an interactive one; until then, its picture.
const Avatar = lazy(() => import("@/vendor/winkfold/index.js").then((module) => ({ default: module.Avatar })));
const AvatarGroup = lazy(() => import("@/vendor/winkfold/index.js").then((module) => ({ default: module.AvatarGroup })));
const FILL = { display: "block", width: "100%", height: "100%" } as const;

type FaceBot = Pick<Bot, "id" | "mascot" | "avatar"> & Partial<Pick<Bot, "name" | "color">>;

// A bot's face: its photo, its mascot, or its Winkfold avatar. With «Interactivo» on, the live one: eyes follow the
// cursor (blocks, stamps), a click reacts (profiles), the rest tilt and pop.
export const BotFace = ({ bot, size }: { bot: FaceBot; size?: number }) => {
  const picture = <img src={botImage(bot)} alt="" />;
  if (bot.avatar || !isWinkfoldMascot(bot.mascot)) return picture;
  const choice = parseWinkfoldMascot(bot.mascot);
  if (!choice.interactive) return picture;
  return (
    <Suspense fallback={picture}>
      <Avatar {...winkfoldProps(choice, bot.name ?? "", bot.color)} size={size ?? "100%"} interactive style={FILL} />
    </Suspense>
  );
};

// A Winkfold mascot that is not saved yet («Nuevo bot»): always the live face, it follows the name as you type.
export const WinkfoldFace = ({ mascot, name, color }: { mascot: string; name: string; color?: string }) => {
  const choice = parseWinkfoldMascot(mascot);
  return (
    <Suspense fallback={null}>
      <Avatar {...winkfoldProps(choice, name.trim() || "Bot nuevo", color)} size="100%" interactive={choice.interactive} style={FILL} />
    </Suspense>
  );
};

// The library's AvatarGroup for a group with Winkfold members: they keep their face, the rest go in as pictures.
export const WinkfoldGroup = ({ bots, size, fallback }: { bots: FaceBot[]; size: number; fallback: ReactNode }) => {
  const members = bots.map((bot) => {
    if (bot.avatar || !isWinkfoldMascot(bot.mascot)) return { name: bot.name ?? "bot", src: botImage(bot) };
    const { name, variant, avatar, colors } = winkfoldProps(parseWinkfoldMascot(bot.mascot), bot.name ?? "", bot.color ?? BOT_DEFAULT_COLOR) as ReturnType<typeof winkfoldProps> & { avatar?: string; colors?: string[] | string };
    return { name, variant, avatar, colors: colors as never };
  });
  return (
    <Suspense fallback={fallback}>
      <AvatarGroup names={members} max={4} size={size} shape="circle" ringColor="#161616" ringWidth={2} interactive />
    </Suspense>
  );
};
