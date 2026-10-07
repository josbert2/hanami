// vendor/mochi-outfits.js and mochi-extras.js (packages/workspaces/ui), loaded as classic scripts in index.html after
// the engine. MochiExtras wraps a BotEngine: accessories, dancing, the upload and the greeting v2.

interface MochiOutfitInfo {
  id: string;
  name: string;
  color: string;
}

interface MochiOutfitsLibrary {
  OUTFITS: Record<string, unknown>;
  NAMES: string[];
}

interface MochiExtrasLibrary {
  OUTFITS: MochiOutfitInfo[];
  SLOT?: Record<string, string>;
  setOutfit: (engine: MochiBotEngine, id: string | null, options?: { animated?: boolean }) => void;
  setOutfits?: (engine: MochiBotEngine, ids: string[], options?: { animated?: boolean }) => void;
  setDancing: (engine: MochiBotEngine, isOn: boolean) => void;
  playUpload: (engine: MochiBotEngine) => void;
  playGreeting: (engine: MochiBotEngine) => void;
  update: (engine: MochiBotEngine, stepSeconds: number) => void;
  draw: (context: CanvasRenderingContext2D, engine: MochiBotEngine, width: number, height: number) => void;
  isBusy: (engine: MochiBotEngine) => boolean;
}

interface Window {
  MochiOutfits?: MochiOutfitsLibrary;
  MochiExtras?: MochiExtrasLibrary;
}
