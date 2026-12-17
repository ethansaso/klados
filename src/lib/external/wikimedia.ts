import z from "zod";
import type { MediaLicense } from "../../../db/utils/mediaLicense";
import { SUPPORTED_IMAGE_TYPES } from "../storage/utils";

export type WikimediaPhoto = {
  /** Commons page title, e.g. `File:Amanita muscaria.jpg`. */
  fileTitle: string;
  previewUrl: string;
  license: Exclude<MediaLicense, "all-rights-reserved">;
  owner: string;
  source: string;
  title: string;
};

/**
 * Largest standard Commons thumbnail width within our `full` size. Commons
 * pregenerates only standard widths and asks clients to stick to them.
 */
export const WIKIMEDIA_IMPORT_WIDTH = 1920;

const WikimediaImportInfoResponseSchema = z.object({
  query: z
    .object({
      pages: z.record(
        z.string(),
        z.object({
          imageinfo: z
            .array(
              z.object({
                url: z.string(),
                thumburl: z.string().optional(),
                width: z.number(),
                mime: z.string(),
              }),
            )
            .optional(),
        }),
      ),
    })
    .optional(),
});

const WikimediaImageInfoResponseSchema = z.object({
  query: z
    .object({
      pages: z.record(
        z.string(),
        z.object({
          title: z.string(),
          imageinfo: z
            .array(
              z.object({
                url: z.string(),
                thumburl: z.string().optional(),
                descriptionurl: z.string().optional(),
                extmetadata: z
                  .object({
                    LicenseShortName: z
                      .object({ value: z.string() })
                      .optional(),
                    Artist: z.object({ value: z.string() }).optional(),
                  })
                  .optional(),
              }),
            )
            .optional(),
        }),
      ),
    })
    .optional(),
});

/**
 * URL to import a Commons file from.
 * 1) It's a raster format we store and already within {@link WIKIMEDIA_IMPORT_WIDTH} take original
 * 2) Otherwise, use API's thumbnail. (SVGs take the thumbnail)
 */
export async function fetchWikimediaImportUrl(
  fileTitle: string,
): Promise<string> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(fileTitle)}&prop=imageinfo&iiprop=url%7Csize%7Cmime&iiurlwidth=${WIKIMEDIA_IMPORT_WIDTH}&format=json&origin=*`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Wikimedia lookup failed: ${res.status}`);
  const parsed = WikimediaImportInfoResponseSchema.parse(await res.json());
  const info = Object.values(parsed.query?.pages ?? {})[0]?.imageinfo?.[0];
  if (!info) throw new Error("Wikimedia file not found.");

  const storableRaster =
    info.mime !== "image/svg+xml" &&
    (SUPPORTED_IMAGE_TYPES as readonly string[]).includes(info.mime);
  return storableRaster && info.width <= WIKIMEDIA_IMPORT_WIDTH
    ? info.url
    : (info.thumburl ?? info.url);
}

/** Searches Commons files and returns the first 9 that have a recognized Creative Commons or public domain license. */
export async function searchWikimediaPhotos(
  query: string,
  signal?: AbortSignal,
): Promise<WikimediaPhoto[]> {
  const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=20&prop=imageinfo&iiprop=url%7Cextmetadata&iiextmetadatafilter=LicenseShortName%7CArtist&iiurlwidth=400&format=json&origin=*`;

  const res = await fetch(searchUrl, { signal });
  if (!res.ok) throw new Error(`Failed: ${res.status}`);
  const data: unknown = await res.json();

  const media = extractWikimediaPhotos(data);
  if (media === null) {
    throw new Error(
      "Failed to parse Wikimedia response. Please contact Klados developers.",
    );
  }

  return media;
}

function parseArtistHtml(html: string): string {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  // Prefer the text of the first anchor (usually the actual author name)
  const firstLink = doc.querySelector("a");
  if (firstLink?.textContent?.trim()) return firstLink.textContent.trim();
  return doc.body.textContent?.trim() ?? "";
}

function parseWikimediaLicense(
  shortName: string,
): Exclude<MediaLicense, "all-rights-reserved"> | null {
  const s = shortName.toLowerCase().trim();
  if (s === "cc0" || s.startsWith("public domain") || s === "pd") return "cc0";
  if (s.startsWith("cc by-nc-nd")) return "cc-by-nc-nd";
  if (s.startsWith("cc by-nc-sa")) return "cc-by-nc-sa";
  if (s.startsWith("cc by-nc")) return "cc-by-nc";
  if (s.startsWith("cc by-nd")) return "cc-by-nd";
  if (s.startsWith("cc by-sa")) return "cc-by-sa";
  if (s.startsWith("cc by")) return "cc-by";
  return null;
}

function extractWikimediaPhotos(data: unknown): WikimediaPhoto[] | null {
  const parsed = WikimediaImageInfoResponseSchema.safeParse(data);
  if (!parsed.success) return null;
  if (!parsed.data.query) return [];

  return Object.values(parsed.data.query.pages)
    .flatMap((page) => {
      const info = page.imageinfo?.[0];
      if (!info) return [];
      const licenseShortName = info.extmetadata?.LicenseShortName?.value ?? "";
      const license = parseWikimediaLicense(licenseShortName);
      if (!license) return [];
      const owner = parseArtistHtml(info.extmetadata?.Artist?.value ?? "");
      return [
        {
          fileTitle: page.title,
          previewUrl: info.thumburl ?? info.url,
          license,
          owner,
          source: info.descriptionurl ?? info.url,
          title: page.title
            .replace(/^File:/i, "")
            .replace(/\.[^.]+$/, "")
            .trim(),
        } satisfies WikimediaPhoto,
      ];
    })
    .slice(0, 9);
}
