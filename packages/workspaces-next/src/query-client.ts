import { QueryClient } from "@tanstack/react-query";
import { QUERY_STALE_MS } from "./constants";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: QUERY_STALE_MS, refetchOnWindowFocus: false, retry: 1 },
  },
});
