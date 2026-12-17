import { queryOptions } from "@tanstack/react-query";
import { getCharacterFn } from "../server-fns/characters/getCharacterFn";
import { listCharactersFn } from "../server-fns/characters/listCharactersFn";
import { listUnitFamiliesFn } from "../server-fns/units/listUnitFamiliesFn";

export const characterQueries = {
  keyAll: () => ["characters"] as const,
  keyAllFor: (id: number) => [...characterQueries.keyAll(), id] as const,

  list: (page: number, pageSize: number, opts?: { q?: string }) =>
    queryOptions({
      queryKey: [
        ...characterQueries.keyAll(),
        "list",
        { page, pageSize, q: opts?.q ?? null },
      ] as const,
      queryFn: () => listCharactersFn({ data: { page, pageSize, ...opts } }),
    }),

  unitFamilies: (q?: string) =>
    queryOptions({
      queryKey: [
        ...characterQueries.keyAll(),
        "unitFamilies",
        { q: q ?? null },
      ] as const,
      queryFn: () => listUnitFamiliesFn({ data: { q } }),
    }),

  detail: (id: number) =>
    queryOptions({
      queryKey: [...characterQueries.keyAllFor(id), "detail"] as const,
      queryFn: () => getCharacterFn({ data: { id } }),
    }),
};
