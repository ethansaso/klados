import { queryOptions } from "@tanstack/react-query";
import { getFeatureFn } from "../server-fns/features/getFeatureFn";
import { listFeaturesFn } from "../server-fns/features/listFeaturesFn";
import { listFeatureSuggestionsFn } from "../server-fns/suggestions/listFeatureSuggestionsFn";

export const featureQueries = {
  keyAll: () => ["features"] as const,
  keyAllFor: (id: number) => [...featureQueries.keyAll(), id] as const,

  list: (
    page: number,
    pageSize: number,
    opts?: { q?: string; ids?: number[] },
  ) =>
    queryOptions({
      queryKey: [
        ...featureQueries.keyAll(),
        "list",
        {
          page,
          pageSize,
          q: opts?.q ?? null,
          ids: opts?.ids ? [...opts.ids].sort((a, b) => a - b) : null,
        },
      ] as const,
      queryFn: () => listFeaturesFn({ data: { page, pageSize, ...opts } }),
    }),

  suggestions: (q: string) =>
    queryOptions({
      queryKey: [...featureQueries.keyAll(), "suggestions", { q }] as const,
      queryFn: () => listFeatureSuggestionsFn({ data: { q } }),
    }),

  detail: (id: number) =>
    queryOptions({
      queryKey: [...featureQueries.keyAllFor(id), "detail"] as const,
      queryFn: () => getFeatureFn({ data: { id } }),
    }),
};
