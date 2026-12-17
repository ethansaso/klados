import { queryOptions } from "@tanstack/react-query";
import { listCharacterStateFilterSuggestionsFn } from "../server-fns/suggestions/listCharacterStateFilterSuggestionsFn";
import { listCharacterStateSuggestionsFn } from "../server-fns/suggestions/listCharacterStateSuggestionsFn";
import { getTraitValueFn } from "../server-fns/traits/getTraitValueFn";
import { listSynonymCandidatesFn } from "../server-fns/traits/listSynonymCandidatesFn";
import { listTraitValuesFn } from "../server-fns/traits/listTraitValuesFn";

export const traitQueries = {
  keyAll: () => ["traits"] as const,
  keyAllFor: (id: number) => [...traitQueries.keyAll(), id] as const,

  list: (
    characterId: number,
    page: number,
    pageSize: number,
    opts?: { q?: string; synonymSetId?: number; hexCode?: string },
  ) =>
    queryOptions({
      queryKey: [
        ...traitQueries.keyAll(),
        "list",
        {
          characterId,
          page,
          pageSize,
          q: opts?.q ?? null,
          synonymSetId: opts?.synonymSetId ?? null,
          hexCode: opts?.hexCode ?? null,
        },
      ] as const,
      queryFn: () =>
        listTraitValuesFn({
          data: {
            characterId,
            page,
            pageSize,
            q: opts?.q,
            synonymSetId: opts?.synonymSetId,
            hexCode: opts?.hexCode,
          },
        }),
    }),

  synonymCandidates: (
    characterId: number,
    q: string,
    opts?: { excludeTraitId?: number; limit?: number },
  ) => {
    const limit = opts?.limit ?? 20;
    const excludeTraitId = opts?.excludeTraitId;

    return queryOptions({
      queryKey: [
        ...traitQueries.keyAll(),
        "synonymCandidates",
        { characterId, excludeTraitId: excludeTraitId ?? null, q, limit },
      ] as const,
      queryFn: () =>
        listSynonymCandidatesFn({
          data: { characterId, excludeTraitId, q: q || undefined, limit },
        }),
    });
  },

  /**
   * Fuzzy-matches categorical values within the feature. When `q` parses as a number, it also suggests
   * that number for the feature's single-value characters and as a one-point range for its range characters.
   * When `q` parses as a range, it suggests that range for the range characters. Numeric suggestions come first.
   */
  suggestions: (featureId: number, q: string) =>
    queryOptions({
      queryKey: [
        ...traitQueries.keyAll(),
        "suggestions",
        { featureId, q },
      ] as const,
      queryFn: () =>
        listCharacterStateSuggestionsFn({ data: { featureId, q, limit: 20 } }),
    }),

  /**
   * Fuzzy-matches categorical values across one or all (if `featureId` is omitted) features.
   * When `featureId` is provided and `q` parses as a single number, it also suggests that number for every
   * numeric character of the feature, including within range characters. It does not recognize x-y range form.
   *
   * Intended for use in taxon search filtering.
   */
  filterSuggestions: (opts: { q: string; featureId?: number }) =>
    queryOptions({
      queryKey: [
        ...traitQueries.keyAll(),
        "filterSuggestions",
        { q: opts.q, featureId: opts.featureId ?? null },
      ] as const,
      queryFn: () =>
        listCharacterStateFilterSuggestionsFn({
          data: { q: opts.q, featureId: opts.featureId },
        }),
    }),

  detail: (id: number) =>
    queryOptions({
      queryKey: [...traitQueries.keyAllFor(id), "detail"] as const,
      queryFn: () => getTraitValueFn({ data: { id } }),
    }),
};
