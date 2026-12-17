import { queryOptions } from "@tanstack/react-query";
import type { SourceFilters } from "../domain/sources/search";
import { listSourcesFn } from "../server-fns/sources/listSourcesFn";

export const sourceQueries = {
  keyAll: () => ["sources"] as const,

  list: ({
    page,
    pageSize,
    filters,
  }: {
    page: number;
    pageSize: number;
    filters?: SourceFilters;
  }) =>
    queryOptions({
      queryKey: [
        ...sourceQueries.keyAll(),
        "list",
        {
          page,
          pageSize,
          q: filters?.q ?? null,
          orderBy: filters?.orderBy ?? null,
          orderDir: filters?.orderDir ?? null,
        },
      ] as const,
      queryFn: () =>
        listSourcesFn({
          data: {
            page,
            pageSize,
            q: filters?.q,
            orderBy: filters?.orderBy,
            orderDir: filters?.orderDir,
          },
        }),
    }),
};
