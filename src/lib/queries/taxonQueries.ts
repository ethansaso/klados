import { queryOptions } from "@tanstack/react-query";
import {
  DEFAULT_TAXON_STATUSES,
  type TaxonFilterInput,
  type TaxonFilterToken,
} from "../domain/taxa/search";
import { getTaxonCharacterStatesFn } from "../server-fns/character-states/getTaxonCharacterStatesFn";
import { getDistributionTilesFn } from "../server-fns/distribution-tiles/getDistributionTilesFn";
import { resolveFilterChipsFn } from "../server-fns/filter-chips/resolveFilterChipsFn";
import { getLookalikeDetailsForTaxaFn } from "../server-fns/lookalikes/getLookalikeDetailsForTaxaFn";
import { getLookalikesForTaxonFn } from "../server-fns/lookalikes/getLookalikesForTaxonFn";
import { getTaxonFn } from "../server-fns/taxa/getTaxonFn";
import { listTaxaFn } from "../server-fns/taxa/listTaxaFn";
import { listTaxonEditsAdminFn } from "../server-fns/taxon-edits/listTaxonEditsAdminFn";
import { getSourcesForTaxonFn } from "../server-fns/taxon-sources/getSourcesForTaxonFn";

export const taxonQueries = {
  keyAll: () => ["taxa"] as const,
  keyAllFor: (id: number) => [...taxonQueries.keyAll(), id] as const,

  list: (page: number, pageSize: number, filters?: TaxonFilterInput) => {
    const status = filters?.status ?? DEFAULT_TAXON_STATUSES;
    const statuses = Array.isArray(status) ? status : [status];

    const tokens = (filters?.filters ?? []).filter((token) => token !== null);

    return queryOptions({
      queryKey: [
        ...taxonQueries.keyAll(),
        "list",
        {
          page,
          pageSize,
          q: filters?.q ?? null,
          status: [...statuses].sort(),
          highRank: filters?.highRank ?? null,
          lowRank: filters?.lowRank ?? null,
          hasMedia: filters?.hasMedia ?? null,
          hasMorphology: filters?.hasMorphology ?? null,
          hasEcology: filters?.hasEcology ?? null,
          filters: tokens.map((token) => JSON.stringify(token)).sort(),
          sort: filters?.sort ?? null,
        },
      ] as const,
      queryFn: () =>
        listTaxaFn({
          data: {
            page,
            pageSize,
            q: filters?.q,
            status: statuses,
            highRank: filters?.highRank,
            lowRank: filters?.lowRank,
            hasMedia: filters?.hasMedia,
            hasMorphology: filters?.hasMorphology,
            hasEcology: filters?.hasEcology,
            filters: tokens,
            sort: filters?.sort,
          },
        }),
    });
  },

  editList: (page: number, pageSize: number) =>
    queryOptions({
      queryKey: [
        ...taxonQueries.keyAll(),
        "edits",
        "list",
        { page, pageSize },
      ] as const,
      queryFn: () => listTaxonEditsAdminFn({ data: { page, pageSize } }),
    }),

  /** Bespoke labels for the taxa filter's character chips. */
  filterChips: (tokens: TaxonFilterToken[]) =>
    queryOptions({
      queryKey: [...taxonQueries.keyAll(), "filterChips", tokens] as const,
      queryFn: () => resolveFilterChipsFn({ data: { tokens } }),
      staleTime: 60_000,
    }),

  detail: (id: number) =>
    queryOptions({
      queryKey: [...taxonQueries.keyAllFor(id), "detail"] as const,
      queryFn: () => getTaxonFn({ data: { id } }),
    }),

  characterStates: (id: number) =>
    queryOptions({
      queryKey: [...taxonQueries.keyAllFor(id), "characterStates"] as const,
      queryFn: () => getTaxonCharacterStatesFn({ data: { taxonId: id } }),
    }),

  sources: (id: number) =>
    queryOptions({
      queryKey: [...taxonQueries.keyAllFor(id), "sources"] as const,
      queryFn: () => getSourcesForTaxonFn({ data: { id } }),
    }),

  distributionTiles: (id: number) =>
    queryOptions({
      queryKey: [...taxonQueries.keyAllFor(id), "distributionTiles"] as const,
      queryFn: () => getDistributionTilesFn({ data: { taxonId: id } }),
    }),

  lookalikes: (id: number) =>
    queryOptions({
      queryKey: [...taxonQueries.keyAllFor(id), "lookalikes"] as const,
      queryFn: () => getLookalikesForTaxonFn({ data: { id } }),
    }),

  lookalikeDetails: (id: number, lookalikeId: number) =>
    queryOptions({
      queryKey: [
        ...taxonQueries.keyAllFor(id),
        "lookalikes",
        lookalikeId,
      ] as const,
      queryFn: () =>
        getLookalikeDetailsForTaxaFn({ data: { taxonId: id, lookalikeId } }),
    }),
};
