// Where Lens Sync keeps the files (attachments, bot files…), by their SHA-256. With R2_* in the environment they go to
// a Cloudflare R2 bucket; without them, to the BLOBS_DIRECTORY folder as before. Every upload lands on disk first
// (so its hash is checked before anything is stored) and, with R2, goes up from there and the local copy is dropped.
// While the old disk files are being moved (migrate-blobs-r2.mjs), a file not yet in R2 is still served from disk.
import { GetObjectCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createReadStream, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
const R2_BUCKET = process.env.R2_BUCKET || "lens-sync";
const UPLOAD_PART_BYTES = 16 * 1024 * 1024;
const SIGNED_URL_SECONDS = 60 * 60;

export const r2 =
  R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY
    ? new S3Client({
        region: "auto",
        endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
      })
    : null;
export const R2_BUCKET_NAME = R2_BUCKET;

// Same layout on disk and in the bucket: the first two characters of the hash as a folder.
export const blobKey = (hash) => `${hash.slice(0, 2)}/${hash}`;

const isMissing = (error) => error?.$metadata?.httpStatusCode === 404 || error?.name === "NotFound" || error?.name === "NoSuchKey";

export const createBlobStore = (directory) => {
  mkdirSync(directory, { recursive: true });
  const diskPath = (hash) => join(directory, hash.slice(0, 2), hash);

  const r2Size = async (hash) => {
    try {
      return (await r2.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: blobKey(hash) }))).ContentLength ?? 0;
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  };

  return {
    kind: r2 ? "r2" : "disco",
    diskPath,
    folder: (hash) => join(directory, hash.slice(0, 2)),

    // Whether the file is stored (in R2 or, while migrating, still on disk).
    exists: async (hash) => existsSync(diskPath(hash)) || (r2 ? (await r2Size(hash)) !== null : false),

    // A checked upload sitting at diskPath(hash): with R2 it goes up and the local copy goes away.
    commit: async (hash) => {
      if (!r2) return;
      const file = diskPath(hash);
      await new Upload({
        client: r2,
        params: { Bucket: R2_BUCKET, Key: blobKey(hash), Body: createReadStream(file), ContentLength: statSync(file).size, ContentType: "application/octet-stream" },
        partSize: UPLOAD_PART_BYTES,
      }).done();
      rmSync(file, { force: true });
    },

    // { size, stream } to send it back, or null if it isn't anywhere.
    open: async (hash, { withBody = true } = {}) => {
      const file = diskPath(hash);
      if (existsSync(file)) return { size: statSync(file).size, stream: withBody ? createReadStream(file) : null };
      if (!r2) return null;
      if (!withBody) {
        const size = await r2Size(hash);
        return size === null ? null : { size, stream: null };
      }
      try {
        const object = await r2.send(new GetObjectCommand({ Bucket: R2_BUCKET, Key: blobKey(hash) }));
        return { size: object.ContentLength ?? 0, stream: object.Body };
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },

    // A link that opens the file straight from R2 for an hour (to share one from Espacio); null without R2.
    signedUrl: async (hash, fileName) =>
      r2
        ? getSignedUrl(
            r2,
            new GetObjectCommand({ Bucket: R2_BUCKET, Key: blobKey(hash), ...(fileName ? { ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}` } : {}) }),
            { expiresIn: SIGNED_URL_SECONDS },
          )
        : null,
  };
};
