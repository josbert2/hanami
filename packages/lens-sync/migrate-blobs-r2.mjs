#!/usr/bin/env node
// Moves the files Lens Sync kept on disk (LENS_SYNC_BLOBS) to the R2 bucket (R2_* as for the server). Each file is
// uploaded only if R2 doesn't have it yet, then checked by size. The local copy is deleted only with --borrar, and only
// once R2 has it. It can run while the server is up and be run again: what's already there is skipped.
//
//   node migrate-blobs-r2.mjs            sube lo que falta y deja los archivos en disco
//   node migrate-blobs-r2.mjs --borrar   sube lo que falta y borra cada archivo de disco cuando R2 ya lo tiene
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { createReadStream, existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { blobKey, r2, R2_BUCKET_NAME } from "./blobs.mjs";

const DIRECTORY = process.env.LENS_SYNC_BLOBS ?? join(process.cwd(), "blobs");
const HASH = /^[0-9a-f]{64}$/;
const shouldDelete = process.argv.includes("--borrar");

if (!r2) {
  console.error("Faltan R2_ACCOUNT_ID, R2_ACCESS_KEY_ID o R2_SECRET_ACCESS_KEY.");
  process.exit(1);
}
if (!existsSync(DIRECTORY)) {
  console.log(`No hay carpeta ${DIRECTORY}: nada que mover.`);
  process.exit(0);
}

const sizeInR2 = async (hash) => {
  try {
    return (await r2.send(new HeadObjectCommand({ Bucket: R2_BUCKET_NAME, Key: blobKey(hash) }))).ContentLength ?? 0;
  } catch (error) {
    if (error?.$metadata?.httpStatusCode === 404 || error?.name === "NotFound") return null;
    throw error;
  }
};

const files = readdirSync(DIRECTORY).flatMap((folder) => {
  const path = join(DIRECTORY, folder);
  return statSync(path).isDirectory() ? readdirSync(path).filter((name) => HASH.test(name)).map((name) => join(path, name)) : [];
});
const total = { uploaded: 0, skipped: 0, deleted: 0, failed: 0, bytes: 0 };
console.log(`${files.length} archivos en ${DIRECTORY} → R2 ${R2_BUCKET_NAME}${shouldDelete ? " (borrando de disco)" : ""}`);

for (const [index, file] of files.entries()) {
  const hash = file.slice(-64);
  const size = statSync(file).size;
  try {
    if ((await sizeInR2(hash)) === size) total.skipped += 1;
    else {
      await new Upload({ client: r2, params: { Bucket: R2_BUCKET_NAME, Key: blobKey(hash), Body: createReadStream(file), ContentLength: size, ContentType: "application/octet-stream" } }).done();
      if ((await sizeInR2(hash)) !== size) throw new Error("el tamaño en R2 no coincide");
      total.uploaded += 1;
      total.bytes += size;
    }
    if (shouldDelete) {
      rmSync(file);
      total.deleted += 1;
    }
  } catch (error) {
    total.failed += 1;
    console.error(`  ✗ ${hash}: ${error?.message ?? error}`);
  }
  if ((index + 1) % 100 === 0) console.log(`  ${index + 1}/${files.length}`);
}
console.log(`Subidos ${total.uploaded} (${(total.bytes / 1024 / 1024).toFixed(1)} MB), ya estaban ${total.skipped}, borrados de disco ${total.deleted}, fallaron ${total.failed}.`);
process.exit(total.failed ? 1 : 0);
