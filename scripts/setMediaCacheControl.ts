import "dotenv/config";
import { parseArgs } from "node:util";
import {
  CopyObjectCommand,
  HeadObjectCommand,
  paginateListObjectsV2,
  S3Client,
} from "@aws-sdk/client-s3";
import { s3Env, storageEnv } from "../src/lib/storage/env";
import { IMMUTABLE_CACHE_CONTROL } from "../src/lib/storage/utils";
import { askYesNo } from "./utils/askYesNo";

/*
 * Media uploaded before uploads set Cache-Control has none. Rewrites each
 * object under `media/` in place with it, keeping its content type. Objects
 * that already have it are skipped, so the script is resumable.
 *
 *   npm run media:cache-control -- [--dry-run] [--limit N]
 */

const PREFIX = "media/";
const CONCURRENCY = 8;

const { values } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    limit: { type: "string" },
  },
});
const dryRun = values["dry-run"];
const limit = values.limit === undefined ? undefined : Number(values.limit);
if (limit !== undefined && !(Number.isInteger(limit) && limit > 0)) {
  throw new Error(`--limit must be a positive integer, got ${values.limit}`);
}
if (storageEnv.STORAGE_DRIVER !== "s3") {
  throw new Error(
    'STORAGE_DRIVER must be "s3"; local files get headers from the server.',
  );
}

const client = new S3Client({
  region: s3Env.AWS_REGION,
  endpoint: s3Env.S3_ENDPOINT,
  credentials: {
    accessKeyId: s3Env.AWS_ACCESS_KEY_ID,
    secretAccessKey: s3Env.AWS_SECRET_ACCESS_KEY,
  },
});
const Bucket = s3Env.S3_BUCKET_NAME;

await main();

async function main() {
  const keys = await listKeys();
  console.log(`Bucket "${Bucket}": ${keys.length} objects under ${PREFIX}`);

  const pending: { key: string; contentType: string }[] = [];
  await forEachConcurrently(keys, async (key) => {
    const head = await client.send(new HeadObjectCommand({ Bucket, Key: key }));
    if (head.CacheControl === IMMUTABLE_CACHE_CONTROL) return;
    if (!head.ContentType) throw new Error(`${key} has no content type`);
    pending.push({ key, contentType: head.ContentType });
  });
  pending.sort((a, b) => a.key.localeCompare(b.key));
  const todo = limit === undefined ? pending : pending.slice(0, limit);

  console.log(
    `${pending.length} missing Cache-Control; updating ${todo.length}.`,
  );
  for (const { key, contentType } of todo.slice(0, 10)) {
    console.log(`  ${key} (${contentType})`);
  }
  if (todo.length > 10) console.log(`  …and ${todo.length - 10} more`);
  if (dryRun || todo.length === 0) return;
  if (!(await askYesNo(`Set "${IMMUTABLE_CACHE_CONTROL}"? (y/N) `))) return;

  let done = 0;
  await forEachConcurrently(todo, async ({ key, contentType }) => {
    await client.send(
      new CopyObjectCommand({
        Bucket,
        Key: key,
        CopySource: `${Bucket}/${key.split("/").map(encodeURIComponent).join("/")}`,
        MetadataDirective: "REPLACE",
        ContentType: contentType,
        CacheControl: IMMUTABLE_CACHE_CONTROL,
      }),
    );
    // Confirms the provider honored the replaced headers.
    const head = await client.send(new HeadObjectCommand({ Bucket, Key: key }));
    if (head.CacheControl !== IMMUTABLE_CACHE_CONTROL) {
      throw new Error(
        `${key}: Cache-Control is "${head.CacheControl}" after copy`,
      );
    }
    if (head.ContentType !== contentType) {
      throw new Error(`${key}: content type changed to "${head.ContentType}"`);
    }
    if (++done % 100 === 0) console.log(`  ${done}/${todo.length}`);
  });
  console.log(`Updated ${done} objects.`);
}

async function listKeys(): Promise<string[]> {
  const keys: string[] = [];
  for await (const page of paginateListObjectsV2(
    { client },
    { Bucket, Prefix: PREFIX },
  )) {
    for (const object of page.Contents ?? []) {
      if (object.Key) keys.push(object.Key);
    }
  }
  return keys;
}

/** Stops at the first failure; rerunning picks up where it left off. */
async function forEachConcurrently<T>(
  items: T[],
  fn: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  let failed = false;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
      while (!failed && next < items.length) {
        try {
          await fn(items[next++]!);
        } catch (err) {
          failed = true;
          throw err;
        }
      }
    }),
  );
}
