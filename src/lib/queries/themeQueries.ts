import { queryOptions } from "@tanstack/react-query";
import { getThemeFn } from "../server-fns/theme/getThemeFn";

export const themeQueries = {
  keyAll: () => ["theme"] as const,

  current: () =>
    queryOptions({
      queryKey: [...themeQueries.keyAll(), "current"] as const,
      queryFn: () => getThemeFn(),
      staleTime: Infinity,
    }),
};
