export type CodeSearchScope = "local" | "github";

export interface CodeSearchLine {
  n: number | null;
  text: string;
  ranges: [number, number][];
}

export interface CodeSearchFile {
  repo: string;
  workspaceId?: string;
  path: string;
  url?: string;
  hunks: CodeSearchLine[][];
}

export interface CodeSearchFacet {
  name: string;
  count: number;
}

export interface CodeSearchResult {
  total: number;
  isCapped: boolean;
  files: CodeSearchFile[];
  repos: CodeSearchFacet[];
  paths: CodeSearchFacet[];
}

export interface CodeSearchParams {
  query: string;
  scope: CodeSearchScope;
  isRegex: boolean;
  repo: string;
  path: string;
  lang: string;
}
