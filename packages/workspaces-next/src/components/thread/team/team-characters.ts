import type { CSSProperties } from "react";
import { create } from "zustand";
import { onOfficeHydrated, persistOffice } from "./office-sync";
import { gatherUrl } from "@/components/views/office/gather-images";
import type { CatalogEntry } from "@/components/views/office/office-types";

// A Gather character sheet: 16 frames of 32×32 in a row — facing down (0-2), left (3-5), up (6-8), right (9-11), each
// standing then two steps, and four dancing (12-15). The office draws it at 2× like everything else.
export const CHARACTER_FRAMES = 16;
export const CHARACTER_FRAME_PX = 64;
export type CharacterFacing = "down" | "left" | "up" | "right";
export const CHARACTER_STANDING_FRAME: Record<CharacterFacing, number> = { down: 0, left: 3, up: 6, right: 9 };

// Who a face or an avatar shows: one of the office's four classic sprites (a number, or "me" for yours), or a Gather
// character file ("avatars/…png").
export type CharacterRef = number | "me" | string;

const CLASSIC_SPRITES = 4;
const isCharacterFile = (who: CharacterRef): who is string => typeof who === "string" && who.startsWith("avatars/");

export const classicSpriteOf = (who: number | "me") => (who === "me" ? "av-me" : `av-a${((who - 1) % CLASSIC_SPRITES) + 1}`);

// A face chip (CSS sets its size): the sheet's first frame, so the chip crops the same head as a classic sprite.
export const faceStyle = (who: CharacterRef): CSSProperties =>
  isCharacterFile(who)
    ? ({ backgroundImage: `url(${gatherUrl(who)})`, "--face-cols": CHARACTER_FRAMES } as CSSProperties)
    : { backgroundImage: `url(/team/office/${classicSpriteOf(typeof who === "number" ? who : "me")}.png)` };

// The avatar on the map: a classic sprite class, or the sheet at the frame for where it faces (walking animates it).
// Dancing (an agent that just finished) uses the sheet's last four frames, or the classic sprite's dance image.
const DANCE_FIRST_FRAME = 12;
const DANCE_FRAMES = 4;

export const avatarOnMap = (who: CharacterRef, facing: CharacterFacing, isDancing = false): { className: string; style: CSSProperties } => {
  if (!isCharacterFile(who)) {
    const sprite = classicSpriteOf(typeof who === "number" ? who : "me");
    return { className: isDancing ? `${sprite}-dance is-dancing` : facing === "up" ? `${sprite}-up` : sprite, style: {} };
  }
  if (isDancing) {
    return {
      className: "is-gather is-dancing",
      style: {
        backgroundImage: `url(${gatherUrl(who)})`,
        backgroundSize: `${CHARACTER_FRAMES * CHARACTER_FRAME_PX}px ${CHARACTER_FRAME_PX}px`,
        backgroundPosition: `${-DANCE_FIRST_FRAME * CHARACTER_FRAME_PX}px 0`,
        "--dance-from": `${-DANCE_FIRST_FRAME * CHARACTER_FRAME_PX}px`,
        "--dance-to": `${-(DANCE_FIRST_FRAME + DANCE_FRAMES) * CHARACTER_FRAME_PX}px`,
      } as CSSProperties,
    };
  }
  const frame = CHARACTER_STANDING_FRAME[facing];
  return {
    className: "is-gather",
    style: {
      backgroundImage: `url(${gatherUrl(who)})`,
      backgroundSize: `${CHARACTER_FRAMES * CHARACTER_FRAME_PX}px ${CHARACTER_FRAME_PX}px`,
      backgroundPosition: `${-frame * CHARACTER_FRAME_PX}px 0`,
      "--walk-from": `${-(frame + 1) * CHARACTER_FRAME_PX}px`,
      "--walk-to": `${-(frame + 3) * CHARACTER_FRAME_PX}px`,
    } as CSSProperties,
  };
};

export const isCharacterSheet = (entry: CatalogEntry) => entry.kind === "avatars" && entry.w === 512 && entry.h === 32;

const GROUPS: readonly (readonly [string, RegExp])[] = [
  ["Fiestas", /christmas|halloween|snowman/i],
  ["Graduación", /graduation/i],
  ["Formal", /formaldress|staff/i],
  ["Barba", /beard/i],
  ["Hijab", /hijab/i],
  ["Casual", /casual|female|male|bald|braided|curly|dreadlocks/i],
];

export const characterGroups = ["Todos", ...GROUPS.map(([name]) => name)] as const;

export const characterGroupOf = (entry: CatalogEntry) => GROUPS.find(([, pattern]) => pattern.test(entry.name))?.[0] ?? "Otros";

export const characterName = (entry: CatalogEntry) =>
  entry.name
    .replace(/^(dark|light)_/, (_match, skin: string) => (skin === "dark" ? "Piel oscura · " : "Piel clara · "))
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const MY_CHARACTER_KEY = "lens-office-my-character";

interface MyCharacterState {
  character: string | null;
  setCharacter: (character: string | null) => void;
}

const readMyCharacter = () => {
  try {
    return localStorage.getItem(MY_CHARACTER_KEY);
  } catch {
    return null;
  }
};

// Your own look in every office (this browser).
export const useMyCharacterStore = create<MyCharacterState>((set) => ({
  character: readMyCharacter(),
  setCharacter: (character) => {
    persistOffice(MY_CHARACTER_KEY, character);
    set({ character });
  },
}));

onOfficeHydrated(() => useMyCharacterStore.setState({ character: readMyCharacter() }));

export const useMyCharacter = (): CharacterRef => useMyCharacterStore((state) => state.character) ?? "me";
