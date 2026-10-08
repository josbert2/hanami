import { FLUENT_AIR_DEFAULT_SPOTS, FLUENT_START_TIME } from "./fluent-constants";

type Spot = [number, number];

// Where each colour of a FLOW or AIR recipe sits on the canvas, in % — its pinned spot, or where the engine would put
// it by itself (FLOW drifts it around a home; AIR has fixed homes), so the rings start where the colour already is.
export const spotsOf = (
  type: string,
  stops: string[],
  mesh: unknown,
  flowScale: number,
  flowSpotAt: (index: number, time: number) => [number, number],
): Spot[] =>
  stops.map((_, index) => {
    const pinned = Array.isArray(mesh) ? (mesh[index] as Spot | undefined) : undefined;
    if (pinned) return pinned;
    if (type === "AIR") return FLUENT_AIR_DEFAULT_SPOTS[index % FLUENT_AIR_DEFAULT_SPOTS.length] ?? [50, 50];
    const zoom = 0.4 + (flowScale / 100) * 1.2;
    const [x, y] = flowSpotAt(index, FLUENT_START_TIME);
    return [((x - 0.5) * zoom + 0.5) * 100, ((y - 0.5) * zoom + 0.5) * 100];
  });

export const randomSpots = (count: number): Spot[] => Array.from({ length: count }, () => [8 + Math.random() * 84, 8 + Math.random() * 84]);
