import { queryOptions } from "@tanstack/react-query";
import { getSummaryStatsFn } from "../server-fns/stats/getSummaryStatsFn";

export const statsQueries = {
  keyAll: () => ["stats"] as const,

  summary: () =>
    queryOptions({
      queryKey: [...statsQueries.keyAll(), "summary"] as const,
      queryFn: () => getSummaryStatsFn(),
    }),
};
