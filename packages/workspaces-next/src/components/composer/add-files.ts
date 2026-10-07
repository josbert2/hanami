import { playMochiUpload } from "@/components/mochi/mochi-loop";
import { IMAGE_ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES, PASTE_CARD_MIN_CHARS, PASTE_CARD_MIN_LINES } from "./composer-constants";
import { composerActions } from "./composer-store";
import type { AttachedReference, FileAttachment, QuoteSource } from "./composer-types";
import { compressImage } from "./utils/compress-image";
import { readFileBase64 } from "./utils/read-file-base64";
import { uploadFile } from "./utils/upload-file";

const currentFile = (attachmentId: string) =>
  composerActions().attachments.find((attachment): attachment is FileAttachment => attachment.kind === "file" && attachment.id === attachmentId);

const startUpload = (attachment: FileAttachment, file: File) => {
  const { updateFileAttachment } = composerActions();
  uploadFile(file, {
    onProgress: (progress) => {
      if (currentFile(attachment.id)?.progress !== progress) updateFileAttachment(attachment.id, { progress });
    },
    onDone: (path) => {
      const latest = currentFile(attachment.id);
      updateFileAttachment(attachment.id, { path, progress: 100, status: latest?.isImage && !latest.data ? "reading" : "ready" });
    },
    onError: () => updateFileAttachment(attachment.id, { status: "error" }),
  });
  if (!attachment.isImage) return;
  void readFileBase64(file).then((data) => {
    const latest = currentFile(attachment.id);
    updateFileAttachment(attachment.id, latest?.status === "reading" ? { data, status: "ready" } : { data });
  });
};

// Every file uploads with its progress; images also go to Claude as image blocks, the rest travel by path.
export const addComposerFiles = (files: Iterable<File>, sources = new Map<File, string>()) => {
  const added: FileAttachment[] = [];
  const uploads: [FileAttachment, File][] = [];
  for (const file of files) {
    if (IMAGE_ATTACHMENT_TYPES.has(file.type) && file.size > MAX_ATTACHMENT_BYTES) {
      void compressImage(file)
        .then((smaller) => {
          const source = sources.get(file);
          addComposerFiles([smaller], source ? new Map([[smaller, source]]) : undefined);
        })
        .catch(() => {});
      continue;
    }
    const isImage = IMAGE_ATTACHMENT_TYPES.has(file.type);
    const attachment: FileAttachment = {
      kind: "file",
      id: crypto.randomUUID(),
      name: file.name || "imagen",
      mediaType: file.type,
      isImage,
      url: isImage ? URL.createObjectURL(file) : "",
      data: null,
      progress: 0,
      status: "uploading",
      path: null,
      source: sources.get(file) ?? null,
    };
    added.push(attachment);
    uploads.push([attachment, file]);
  }
  if (!added.length) return;
  composerActions().addAttachments(added);
  for (const [attachment, file] of uploads) startUpload(attachment, file);
  playMochiUpload();
};

// A big paste becomes a card instead of flooding the composer; returns false when the text should paste normally.
export const addPastedText = (pastedText: string) => {
  const lineCount = pastedText.split("\n").length;
  if (lineCount <= PASTE_CARD_MIN_LINES && pastedText.length <= PASTE_CARD_MIN_CHARS) return false;
  composerActions().addAttachments([{ kind: "paste", id: crypto.randomUUID(), text: pastedText, lines: lineCount, status: "ready" }]);
  return true;
};

export const addQuote = (text: string, source: QuoteSource | null) => composerActions().addAttachments([{ kind: "quote", id: crypto.randomUUID(), text, source, status: "ready" }]);

export const addComposerReference = (reference: AttachedReference) =>
  composerActions().addAttachments([{ kind: "reference", id: crypto.randomUUID(), reference, status: "ready" }]);
