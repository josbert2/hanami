import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { CodeSearchParams, CodeSearchResult } from "./code-search-types";

export const codeSearchQuery = (params: CodeSearchParams) =>
  queryOptions({
    queryKey: ["code-search", params],
    queryFn: ({ signal }) => {
      const search = new URLSearchParams({ query: params.query, scope: params.scope, isRegex: params.isRegex ? "1" : "0", repo: params.repo, path: params.path, lang: params.lang });
      return apiRequest<CodeSearchResult>(`/code-search?${search}`, { signal });
    },
    enabled: params.query.trim().length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: false,
  });
