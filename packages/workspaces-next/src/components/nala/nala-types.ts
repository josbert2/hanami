export interface NalaNeed {
  id: string;
  label: string;
  value: number;
}

export interface NalaSnapshot {
  state: string;
  label: string | null;
  anim: string;
  asking: string | null;
  angry: boolean;
  energy: number;
  needs: NalaNeed[];
}

export interface NalaDiaryEntry {
  at: number;
  tipo: string;
  texto: string;
}

export type NalaTotals = Record<string, number>;

export interface NalaSpriteMeta {
  cell: [number, number];
  animations: Record<string, { row: number }>;
}

export interface NalaCommand {
  type: string;
}
