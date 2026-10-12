import type { Rotation } from "@/types";

export const orientedSize = (width: number, height: number, rotation: Rotation) =>
  rotation === 90 || rotation === 270 ? { width: height, height: width } : { width, height };

export const buildOrientedCanvas = (image: HTMLImageElement, rotation: Rotation, isFlipped: boolean) => {
  const size = orientedSize(image.naturalWidth, image.naturalHeight, rotation);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.translate(size.width / 2, size.height / 2);
  context.rotate((rotation * Math.PI) / 180);
  if (isFlipped) context.scale(-1, 1);
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  return canvas;
};
