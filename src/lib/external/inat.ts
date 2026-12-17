import z from "zod";
import type { TaxonRank } from "../../../db/schema/schema";
import {
  MEDIA_LICENSES,
  type MediaLicense,
} from "../../../db/utils/mediaLicense";
import type { UploadMediaWireItem } from "../domain/media/validation";
import type { NameItem } from "../domain/taxon-names/validation";
import type { ExternalCandidate } from "./types";

export type InatPhotoSize =
  "square" | "thumb" | "small" | "medium" | "large" | "original";

export type InatPhoto = {
  /** iNat's `medium` (500px), for selection. */
  previewUrl: string;
  /** iNat's `original` (2048px), for importing. */
  originalUrl: string;
  license: Exclude<MediaLicense, "all-rights-reserved">;
  owner: string;
  source: string;
  name: string | undefined;
};

export type InatTaxonImport = {
  names: NameItem[];
  photos: InatPhoto[];
};

type InatRawName = z.infer<typeof InatRawNameSchema>;

type InatRawPhoto = {
  id: number;
  mediumUrl: string;
  licenseCode: string | null;
  owner: string;
  name: string | undefined;
};

export const INAT_API_URL = "https://api.inaturalist.org/v1";
/** Openly licensed photos; `static.inaturalist.org` hosts the rest. */
export const INAT_OPEN_DATA_HOST = "inaturalist-open-data.s3.amazonaws.com";

export const INTERNAL_RANK_TO_INAT_MAPPING: Record<TaxonRank, string | null> = {
  kingdom: "kingdom",
  phylum: "phylum",
  subphylum: "subphylum",
  superclass: "superclass",
  class: "class",
  subclass: "subclass",
  infraclass: "infraclass",
  superorder: "superorder",
  order: "order",
  suborder: "suborder",
  infraorder: "infraorder",
  superfamily: "superfamily",
  family: "family",
  subfamily: "subfamily",
  supertribe: "supertribe",
  tribe: "tribe",
  subtribe: "subtribe",
  genus: "genus",
  subgenus: "subgenus",
  section: "section",
  subsection: "subsection",
  complex: "complex",
  species: "species",
  subspecies: "subspecies",
  variety: "variety",
  form: "form",
};

const SUGGEST_LIMIT = 5;
const MAX_PHOTOS = 9;
/** Slack for observations skipped as duplicates or unusable. */
const FALLBACK_OBSERVATION_LIMIT = MAX_PHOTOS * 2;

const ALLOWED_LICENSES = MEDIA_LICENSES.filter(
  (l) => l !== "all-rights-reserved",
) as readonly Exclude<MediaLicense, "all-rights-reserved">[];

const InatSearchResponseSchema = z.object({
  results: z.array(z.object({ id: z.number() })),
});

const InatTaxonDetailSchema = z.object({
  id: z.number(),
  name: z.string(),
  rank: z.string(),
  preferred_common_name: z.string().optional(),
  default_photo: z.object({ medium_url: z.string() }).nullable().optional(),
  ancestors: z.array(z.object({ name: z.string() })).optional(),
});

const InatTaxaDetailResponseSchema = z.object({
  results: z.array(InatTaxonDetailSchema),
});

const InatRawNameSchema = z.object({
  name: z.string(),
  locale: z.string(),
  is_valid: z.boolean().optional(),
});

// Parsed separately from photos, so a malformed one doesn't sink the other
const InatNamesResponseSchema = z.object({
  results: z
    .array(z.object({ names: z.array(InatRawNameSchema).optional() }))
    .optional(),
});

const InatPhotosResponseSchema = z.object({
  results: z.array(
    z.object({
      name: z.string().optional(),
      taxon_photos: z
        .array(
          z.object({
            photo: z.object({
              id: z.number(),
              medium_url: z.string(),
              license_code: z.string().nullable(), // iNat: null => ARR
              attribution_name: z.string().nullable(),
            }),
          }),
        )
        .optional(),
    }),
  ),
});

const InatObservationsResponseSchema = z.object({
  results: z.array(
    z.object({
      taxon: z.object({ name: z.string() }).nullable().optional(),
      user: z.object({
        login: z.string(),
        name: z.string().nullable().optional(),
      }),
      photos: z.array(
        z.object({
          id: z.number(),
          url: z.string().nullable(),
          license_code: z.string().nullable(),
          hidden: z.boolean().optional(),
        }),
      ),
    }),
  ),
});

const AllowedLicenseSchema = z.enum(ALLOWED_LICENSES);

/**
 * `.../photos/{id}/{from}.jpg` → `.../photos/{id}/{to}.jpg`, for Open Data
 * photos only; null otherwise. Some older photos have no extension (`medium.`).
 */
export function resizeOpenDataPhotoUrl(
  photoUrl: string,
  from: InatPhotoSize,
  to: InatPhotoSize,
): string | null {
  let url: URL;
  try {
    url = new URL(photoUrl);
  } catch {
    return null;
  }
  if (url.hostname !== INAT_OPEN_DATA_HOST) return null;
  const pathname = url.pathname.replace(
    new RegExp(`/${from}(\\.\\w*)$`),
    `/${to}$1`,
  );
  if (pathname === url.pathname) return null;
  url.pathname = pathname;
  return url.toString();
}

/** Falls back to any rank if none match. */
export async function searchInatCandidates(
  name: string,
  rank: TaxonRank,
  signal: AbortSignal,
): Promise<ExternalCandidate[]> {
  const url = new URL(`${INAT_API_URL}/taxa`);
  url.searchParams.set("q", name);
  url.searchParams.set("per_page", String(SUGGEST_LIMIT));

  const inatRank = INTERNAL_RANK_TO_INAT_MAPPING[rank];
  if (inatRank) url.searchParams.set("rank", inatRank);

  let ids = await searchIds(url, signal);
  if (ids.length === 0 && inatRank) {
    url.searchParams.delete("rank");
    ids = await searchIds(url, signal);
  }
  if (ids.length === 0) return [];

  // Search results omit ancestor names; the by-ID endpoint has them
  const res = await fetch(`${INAT_API_URL}/taxa/${ids.join(",")}`, { signal });
  if (!res.ok) throw new Error(`iNaturalist lookup failed: ${res.status}`);
  const { results } = InatTaxaDetailResponseSchema.parse(await res.json());
  const byId = new Map(results.map((t) => [t.id, t]));

  return ids.flatMap((id) => {
    const t = byId.get(id);
    if (!t) return [];
    return [
      {
        id: t.id,
        scientificName: t.name,
        rank: t.rank,
        link: `https://www.inaturalist.org/taxa/${t.id}`,
        commonName: t.preferred_common_name,
        imgSrc: t.default_photo?.medium_url,
        lineage: (t.ancestors ?? []).map((a) => a.name),
      },
    ];
  });
}

export async function fetchInatImport(
  inatId: number,
  signal?: AbortSignal,
): Promise<InatTaxonImport> {
  const url = new URL(`${INAT_API_URL}/taxa/${inatId}`);
  url.searchParams.set("all_names", "true");

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`iNaturalist lookup failed: ${res.status}`);
  const data: unknown = await res.json();

  const photos = parseInatPhotos(data);
  if (!photos) {
    throw new Error(
      "Failed to parse iNaturalist response. Please contact Klados developers.",
    );
  }
  if (photos.length < MAX_PHOTOS) {
    // Best-effort: cover photos and names stand on their own
    const fallback = await fetchObservationPhotos(inatId, signal).catch(
      () => [],
    );
    const seen = new Set(photos.map((p) => p.source));
    for (const p of fallback) {
      if (photos.length >= MAX_PHOTOS) break;
      if (seen.has(p.source)) continue;
      seen.add(p.source);
      photos.push(p);
    }
  }
  return { names: parseInatNames(data), photos };
}

export function inatPhotoToUploadItem(p: InatPhoto): UploadMediaWireItem {
  return {
    type: "url",
    url: p.originalUrl,
    license: p.license,
    owner: p.owner,
    source: p.source,
    title: p.name ?? "Unknown",
  };
}

async function searchIds(url: URL, signal: AbortSignal): Promise<number[]> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`iNaturalist search failed: ${res.status}`);
  return InatSearchResponseSchema.parse(await res.json()).results.map(
    (r) => r.id,
  );
}

function parseInatNames(data: unknown): NameItem[] {
  const parsed = InatNamesResponseSchema.safeParse(data);
  const raw = parsed.success ? (parsed.data.results?.[0]?.names ?? []) : [];
  return normalizeInatNames(raw);
}

/** Usably-licensed photos only; null if malformed. */
function parseInatPhotos(data: unknown): InatPhoto[] | null {
  const parsed = InatPhotosResponseSchema.safeParse(data);
  if (!parsed.success) return null;
  const taxon = parsed.data.results[0];

  return (taxon?.taxon_photos ?? [])
    .flatMap(({ photo: p }) =>
      toInatPhoto({
        id: p.id,
        mediumUrl: p.medium_url,
        licenseCode: p.license_code,
        owner: p.attribution_name ?? "",
        name: taxon?.name,
      }),
    )
    .slice(0, MAX_PHOTOS);
}

/** First photos of the most-faved research-grade observations, usably-licensed only. */
async function fetchObservationPhotos(
  inatId: number,
  signal?: AbortSignal,
): Promise<InatPhoto[]> {
  const url = new URL(`${INAT_API_URL}/observations`);
  url.searchParams.set("taxon_id", String(inatId));
  url.searchParams.set("quality_grade", "research");
  url.searchParams.set("photos", "true");
  // Matches any photo; the first photo's license is checked below
  url.searchParams.set(
    "photo_license",
    ALLOWED_LICENSES.filter((l) => l !== "unknown").join(","),
  );
  url.searchParams.set("order_by", "votes");
  url.searchParams.set("per_page", String(FALLBACK_OBSERVATION_LIMIT));

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`iNaturalist lookup failed: ${res.status}`);
  const parsed = InatObservationsResponseSchema.safeParse(await res.json());
  if (!parsed.success) return [];

  return parsed.data.results.flatMap((o) => {
    const p = o.photos[0];
    const mediumUrl =
      p?.url && !p.hidden && resizeOpenDataPhotoUrl(p.url, "square", "medium");
    if (!p || !mediumUrl) return [];
    return toInatPhoto({
      id: p.id,
      mediumUrl,
      licenseCode: p.license_code,
      // Matches how iNat fills `attribution_name` on taxon photos
      owner: o.user.name || o.user.login,
      name: o.taxon?.name,
    });
  });
}

/** Empty unless usably licensed and on Open Data. */
function toInatPhoto(p: InatRawPhoto): InatPhoto[] {
  const lic = AllowedLicenseSchema.safeParse(p.licenseCode);
  const originalUrl = resizeOpenDataPhotoUrl(p.mediumUrl, "medium", "original");
  if (!lic.success || !originalUrl) return [];
  return [
    {
      previewUrl: p.mediumUrl,
      originalUrl,
      license: lic.data,
      owner: p.owner,
      source: `https://www.inaturalist.org/photos/${p.id}`,
      name: p.name,
    },
  ];
}

function normalizeInatNames(rawNames: InatRawName[]): NameItem[] {
  const seenLocales = new Set<string>();

  // Find preferred scientific name: first is_valid sci, else first sci.
  const preferredSci =
    rawNames.find((n) => n.locale === "sci" && n.is_valid)?.name ??
    rawNames.find((n) => n.locale === "sci")?.name ??
    null;

  return rawNames.flatMap((n) => {
    const { name, locale } = n;
    if (!name || !locale) return [];

    if (locale === "sci") {
      return [
        {
          value: name,
          locale,
          isPreferred: preferredSci === name,
        },
      ];
    }

    const isPreferred = !seenLocales.has(locale);
    seenLocales.add(locale);

    return [
      {
        value: name,
        locale,
        isPreferred,
      },
    ];
  });
}
