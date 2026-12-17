import { queryOptions } from "@tanstack/react-query";
import { listMediaFn } from "../server-fns/media/listMediaFn";

export const mediaQueries = {
  keyAll: () => ["media"] as const,

  list: (page: number, pageSize: number, opts?: { q?: string }) =>
    queryOptions({
      queryKey: [
        ...mediaQueries.keyAll(),
        "list",
        { page, pageSize, q: opts?.q ?? null },
      ] as const,
      queryFn: () => listMediaFn({ data: { page, pageSize, ...opts } }),
    }),
};
