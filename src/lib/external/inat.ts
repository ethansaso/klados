export type InatPhotoSize =
  "square" | "thumb" | "small" | "medium" | "large" | "original";

export const INAT_API_URL = "https://api.inaturalist.org/v1";
/** Openly licensed photos; `static.inaturalist.org` hosts the rest. */
export const INAT_OPEN_DATA_HOST = "inaturalist-open-data.s3.amazonaws.com";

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
