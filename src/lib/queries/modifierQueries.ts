import { queryOptions } from "@tanstack/react-query";
import { getModifierFn } from "../server-fns/modifiers/getModifierFn";
import { getModifierGroupFn } from "../server-fns/modifiers/getModifierGroupFn";
import { listModifierGroupsFn } from "../server-fns/modifiers/listModifierGroupsFn";
import { listModifiersFn } from "../server-fns/modifiers/listModifiersFn";
import { listModifierStateSuggestionsFn } from "../server-fns/suggestions/listModifierStateSuggestionsFn";

export const modifierQueries = {
  keyAll: () => ["modifiers"] as const,
  keyAllFor: (id: number) => [...modifierQueries.keyAll(), id] as const,
  keyGroups: () => [...modifierQueries.keyAll(), "groups"] as const,

  groupList: (page: number, pageSize: number, opts?: { q?: string }) =>
    queryOptions({
      queryKey: [
        ...modifierQueries.keyGroups(),
        "list",
        { page, pageSize, q: opts?.q ?? null },
      ] as const,
      queryFn: () =>
        listModifierGroupsFn({ data: { page, pageSize, q: opts?.q } }),
    }),

  groupDetail: (id: number) =>
    queryOptions({
      queryKey: [...modifierQueries.keyGroups(), id, "detail"] as const,
      queryFn: () => getModifierGroupFn({ data: { id } }),
    }),

  list: (
    groupId: number,
    page: number,
    pageSize: number,
    opts?: { q?: string; excludeId?: number },
  ) =>
    queryOptions({
      queryKey: [
        ...modifierQueries.keyAll(),
        "list",
        {
          groupId,
          page,
          pageSize,
          q: opts?.q ?? null,
          excludeId: opts?.excludeId ?? null,
        },
      ] as const,
      queryFn: () =>
        listModifiersFn({
          data: {
            groupId,
            page,
            pageSize,
            q: opts?.q,
            excludeId: opts?.excludeId,
          },
        }),
    }),

  suggestions: (q: string) =>
    queryOptions({
      queryKey: [...modifierQueries.keyAll(), "suggestions", { q }] as const,
      queryFn: () => listModifierStateSuggestionsFn({ data: { q, limit: 30 } }),
    }),

  detail: (id: number) =>
    queryOptions({
      queryKey: [...modifierQueries.keyAllFor(id), "detail"] as const,
      queryFn: () => getModifierFn({ data: { id } }),
    }),
};
