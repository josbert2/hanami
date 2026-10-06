declare module "@legacy-ui/features/data.js" {
  export interface LegacyFeature {
    area: string;
    title: string;
    date: string;
    desc: string;
    img?: string;
    how?: string;
    from?: string;
  }
  export const FEATURES: LegacyFeature[];
}
