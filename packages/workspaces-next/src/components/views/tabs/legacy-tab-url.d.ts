declare module "@legacy-ui/tab-url.js" {
  interface CheckedTabLink {
    text: string;
    ok: boolean;
    url?: string;
    reason?: string;
  }
  export const tabUrlKey: (value: string) => string;
  export const readTabLinks: (text: string) => CheckedTabLink[];
}
