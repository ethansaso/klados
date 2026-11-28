import crypto from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import { db } from "../../../../db/client";
import { storage } from "../../storage";
import { mediaVariantKeys } from "../../storage/mediaSizes";
import {
  IMMUTABLE_CACHE_CONTROL,
  type SupportedImageType,
} from "../../storage/utils";
import { renderVariants } from "./renderVariants";
import {
  bulkInsertMedia,
  deleteMediaById,
  listMediaQuery,
  selectMediaByContentHashes,
  selectMediaById,
  updateMediaById,
} from "./repo";
import type {
  InsertMediaArgs,
  MediaDTO,
  MediaPaginatedResult,
  MediaPatch,
  UploadedMediaResult,
} from "./types";
import type { MediaMeta, UpdateMediaInput } from "./validation";

export type UploadMediaInput = MediaMeta & {
  body: Buffer;
  contentType: SupportedImageType;
  uploadedBy?: string;
};

export async function updateMedia({
  id,
  ...fields
}: UpdateMediaInput): Promise<MediaDTO | null> {
  const patch: MediaPatch = {};
  if (fields.title !== undefined) patch.title = fields.title;
  if (fields.license !== undefined) patch.license = fields.license;
  if (fields.owner !== undefined) patch.owner = fields.owner;
  if (fields.source !== undefined) patch.source = fields.source;

  // Skip if nothing to write
  if (Object.keys(patch).length === 0) return selectMediaById(db, id);

  return db.transaction((tx) => updateMediaById(tx, id, patch));
}

/**
 * Deletes a media item by ID. Removes the DB row first inside a transaction,
 * then deletes its stored files. Returns false if the item did not exist.
 */
export async function deleteMedia(id: number): Promise<boolean> {
  const deleted = await db.transaction(async (tx) => {
    const row = await selectMediaById(tx, id);
    if (!row) return null;
    await deleteMediaById(tx, id);
    return row;
  });

  if (!deleted) return false;
  await Promise.all(mediaVariantKeys(deleted).map((k) => storage.delete(k)));
  return true;
}

/**
 * List media with optional text search (title / owner / source), paginated.
 */
export async function listMedia(args: {
  q?: string;
  page: number;
  pageSize: number;
}): Promise<MediaPaginatedResult> {
  return listMediaQuery(args);
}

/**
 * Uploads one or more media files, deduplicating by content hash. Process for each input item:
 *
 * 1) Computes a SHA-256 hash of the body
 * 2) If a media row with that hash already exists, return w/o insert, and flag `alreadyExisted`. Submitted metadata is NOT applied in this case.
 *    Similarly, repeats within the batch get the first copy's new row and metadata.
 * 3) Otherwise, write every stored size under a UUID-based base key and insert a new media row
 *
 * Guarantees order of items.
 */
export async function uploadMedia(
  inputs: UploadMediaInput[],
): Promise<UploadedMediaResult[]> {
  if (inputs.length === 0) return [];

  const hashes = inputs.map((item) =>
    crypto.createHash("sha256").update(item.body).digest("hex"),
  );
  const existing = await selectMediaByContentHashes(hashes);

  // Determine which inputs are genuinely new. Repeats within the batch share
  // first copy's row.
  type NewItem = { index: number; hash: string; input: UploadMediaInput };
  const newItems: NewItem[] = [];
  const newHashes = new Set<string>();
  for (let i = 0; i < inputs.length; i++) {
    const hash = hashes[i]!;
    const input = inputs[i]!;
    if (!existing.has(hash) && !newHashes.has(hash)) {
      newHashes.add(hash);
      newItems.push({ index: i, hash, input });
    }
  }

  // Write every stored size and build insert args.
  const insertArgs: InsertMediaArgs[] = [];

  await Promise.all(
    newItems.map(async ({ input, hash }) => {
      const storageKey = `media/${uuidv4()}`;
      const { width, height, files } = await renderVariants({
        storageKey,
        contentType: input.contentType,
        body: input.body,
      });
      await Promise.all(
        files.map((file) =>
          storage.upload({
            key: file.key,
            body: file.body,
            contentType: file.contentType,
            cacheControl: IMMUTABLE_CACHE_CONTROL,
          }),
        ),
      );
      // Keep parallel-safe ordering by pushing after upload.
      insertArgs.push({
        storageKey,
        contentType: input.contentType,
        contentHash: hash,
        width,
        height,
        title: input.title,
        license: input.license,
        owner: input.owner,
        source: input.source,
        uploadedBy: input.uploadedBy,
      });
    }),
  );

  // Insert all new rows in one statement.
  const inserted = await db.transaction((tx) =>
    bulkInsertMedia(tx, insertArgs),
  );

  // Build a lookup of newly inserted rows by content hash.
  const insertedByHash = new Map<string, MediaDTO>(
    inserted.map((row) => [row.contentHash!, row]),
  );

  // Merge: return one result per original input, in order.
  return hashes.map((hash) => {
    const existingRow = existing.get(hash);
    const row = existingRow ?? insertedByHash.get(hash);
    if (!row)
      throw new Error(`Media row missing for hash ${hash} after upload`);
    return { media: row, alreadyExisted: Boolean(existingRow) };
  });
}
