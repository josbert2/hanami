declare module "@legacy-ui/ocio/lofito-catalog.js" {
  export interface LofitoScene {
    id: string;
    name: string;
    dayVideo: string;
    nightVideo?: string;
    weatherVideo?: string;
    weatherNightVideo?: string;
    weatherKind?: "rain" | "snow" | "fire";
  }
  export interface LofitoSet {
    id: string;
    name: string;
    effectIds: string[];
    scenes: LofitoScene[];
  }
  export interface LofitoEffect {
    id: string;
    name: string;
    url: string;
  }
  export const LOFITO_EFFECTS: LofitoEffect[];
  export const LOFITO_SETS: LofitoSet[];
}
