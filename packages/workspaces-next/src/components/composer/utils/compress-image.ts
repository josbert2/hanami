import { IMAGE_COMPRESS_ATTEMPTS, IMAGE_COMPRESS_QUALITIES, IMAGE_COMPRESS_SCALE_STEP, IMAGE_MAX_SIDE_PX, MAX_ATTACHMENT_BYTES } from "../composer-constants";

const canvasToBlob = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

// Big images are re-encoded down a quality ladder and, if still too heavy, scaled down, so they still go as images.
export const compressImage = async (file: File) => {
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, IMAGE_MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  for (let attempt = 0; attempt < IMAGE_COMPRESS_ATTEMPTS; attempt++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of IMAGE_COMPRESS_QUALITIES) {
      const blob = await canvasToBlob(canvas, quality);
      if (blob && blob.size <= MAX_ATTACHMENT_BYTES) return new File([blob], `${file.name.replace(/\.\w+$/, "")}.jpg`, { type: "image/jpeg" });
    }
    scale *= IMAGE_COMPRESS_SCALE_STEP;
  }
  throw new Error("No pude achicar la imagen");
};
