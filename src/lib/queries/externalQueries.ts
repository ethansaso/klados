import { queryOptions } from "@tanstack/react-query";
import type { TaxonRank } from "../../../db/schema/schema";
import { searchGbifCandidates } from "../../routes/_app/taxa/-external/gbif";
import {
  fetchInatImport,
  searchInatCandidates,
} from "../../routes/_app/taxa/-external/inat";
import { searchWikimediaPhotos } from "../external/wikimedia";

type CandidateSource = "gbif" | "inat";

/** Both candidate searches have this type, so callers can take either one. */
export type ExternalCandidatesQueryOptions =
  typeof externalQueries.gbifCandidates;

export const externalQueries = {
  keyAll: () => ["external"] as const,
  // The union-typed parameter gives both candidate searches the same key type.
  keyCandidates: (source: CandidateSource) =>
    [...externalQueries.keyAll(), "candidates", source] as const,

  gbifCandidates: (name: string, rank: TaxonRank) =>
    queryOptions({
      queryKey: [...externalQueries.keyCandidates("gbif"), name, rank] as const,
      queryFn: ({ signal }) => searchGbifCandidates(name, rank, signal),
      staleTime: Infinity,
      retry: false,
    }),

  inatCandidates: (name: string, rank: TaxonRank) =>
    queryOptions({
      queryKey: [...externalQueries.keyCandidates("inat"), name, rank] as const,
      queryFn: ({ signal }) => searchInatCandidates(name, rank, signal),
      staleTime: Infinity,
      retry: false,
    }),

  inatTaxonImport: (inatId: number) =>
    queryOptions({
      queryKey: [
        ...externalQueries.keyAll(),
        "inatTaxonImport",
        inatId,
      ] as const,
      queryFn: ({ signal }) => fetchInatImport(inatId, signal),
      // Photo selection is by index, so a refetch mustn't reorder it
      staleTime: Infinity,
    }),

  wikimediaPhotos: (query: string) =>
    queryOptions({
      queryKey: [
        ...externalQueries.keyAll(),
        "wikimediaPhotos",
        query,
      ] as const,
      queryFn: ({ signal }) => searchWikimediaPhotos(query, signal),
    }),
};
