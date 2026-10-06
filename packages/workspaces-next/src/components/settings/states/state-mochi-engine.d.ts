interface MochiBadge {
  kind: string;
  color: number[];
}

interface MochiStateConfig {
  color?: number[];
  badge?: MochiBadge | null;
}

interface MochiBotEngine {
  cfg?: MochiStateConfig;
  colT?: number[];
  setBadge: (badge: MochiBadge | null | undefined) => void;
}
