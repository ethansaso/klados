import { queryOptions } from "@tanstack/react-query";
import { getGuideFn } from "../server-fns/guides/getGuideFn";
import { listGuidesFn } from "../server-fns/guides/listGuidesFn";

export const guideQueries = {
  keyAll: () => ["guides"] as const,
  keyAllFor: (id: number) => [...guideQueries.keyAll(), id] as const,

  list: (page: number, pageSize: number, opts?: { q?: string }) =>
    queryOptions({
      queryKey: [
        ...guideQueries.keyAll(),
        "list",
        { page, pageSize, q: opts?.q ?? null },
      ] as const,
      queryFn: () => listGuidesFn({ data: { page, pageSize, ...opts } }),
    }),

  detail: (id: number) =>
    queryOptions({
      queryKey: [...guideQueries.keyAllFor(id), "detail"] as const,
      queryFn: () => getGuideFn({ data: { id } }),
    }),
};
