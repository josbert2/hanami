import { memo } from "react";
import { Mochi } from "@/components/mochi/mochi";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import { BUBBLE_MAX_CHARS, BUBBLE_TONES } from "../office-constants";
import type { Point } from "../office-types";
import type { SalasActor } from "./salas-motion";

const OFFICE_MOCHI_PX = 48;
const OFFICE_MOCHI_RESOLUTION_PX = 96;
const HELPER_MOCHI_PX = 30;
const HELPER_MOCHI_RESOLUTION_PX = 64;

interface SalasActorsProps {
  actors: SalasActor[];
  me: Point;
  onOpen: (actor: SalasActor) => void;
}

const ActorButton = memo(
  ({ actor, onOpen }: { actor: SalasActor; onOpen: (actor: SalasActor) => void }) => {
    const { workspace, info, position, walk, isWalking, mood } = actor;
    const bubbleTone = BUBBLE_TONES[info.status] ?? "";
    return (
      <button
        type="button"
        className={`office-actor is-${info.status}${isWalking ? " is-walking" : ""}${walk.facesLeft ? " faces-left" : ""}`}
        data-office-workspace={workspace.id}
        style={{
          left: `${position.x.toFixed(1)}px`,
          top: `${position.y.toFixed(1)}px`,
          "--walk-ms": `${walk.walkMs}ms`,
        }}
        title={`Abrir ${workspace.name}`}
        onClick={() => onOpen(actor)}
      >
        <Mochi
          className="office-mochi"
          sizePx={OFFICE_MOCHI_PX}
          resolutionPx={OFFICE_MOCHI_RESOLUTION_PX}
          state={mood}
          color={mochiColorFor(actor.workspace)}
          emote={workspace.mochiEmote ?? ""}
          outfit={mochiOutfitFor(actor.workspace)}
        />
        {info.text ? (
          <span className={`office-bubble ${bubbleTone}`}>
            {info.text.slice(0, BUBBLE_MAX_CHARS)}
          </span>
        ) : null}
        <span className="office-name" style={{ "--ws": workspace.color }}>
          {workspace.name}
        </span>
      </button>
    );
  },
);

// Salas: the Mochis on top of the furniture canvas. Each one is the real engine canvas, so it keeps every mood, and
// it walks to a new spot with a CSS transition (its element is kept, only its position changes).
export const SalasActors = ({ actors, me, onOpen }: SalasActorsProps) => (
  <>
    {actors.map((actor) => [
      <ActorButton key={actor.workspace.id} actor={actor} onOpen={onOpen} />,
      actor.helper ? (
        <span
          key={`${actor.workspace.id}-helper`}
          className="office-helper"
          style={{ left: `${actor.helper.x}px`, top: `${actor.helper.y}px` }}
        >
          <Mochi
            sizePx={HELPER_MOCHI_PX}
            resolutionPx={HELPER_MOCHI_RESOLUTION_PX}
            state="working"
            color={mochiColorFor(actor.workspace)}
            emote={actor.workspace.mochiEmote ?? ""}
            outfit={mochiOutfitFor(actor.workspace)}
          />
        </span>
      ) : null,
    ])}
    <span className="office-me" style={{ left: `${me.x}px`, top: `${me.y}px` }}>
      Tú
    </span>
  </>
);
