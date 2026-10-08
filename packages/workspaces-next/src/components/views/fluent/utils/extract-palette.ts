import { FLUENT_PALETTE_SAMPLE_PX } from "../fluent-constants";

type Rgb = [number, number, number];

const toHex = ([red, green, blue]: Rgb) => `#${[red, green, blue].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
const luminance = ([red, green, blue]: Rgb) => 0.2126 * red + 0.7152 * green + 0.0722 * blue;

// Median cut: the pixels split again and again along their widest channel, each box averaged into one colour.
const medianCut = (pixels: Rgb[], count: number): Rgb[] => {
  let boxes: Rgb[][] = [pixels];
  while (boxes.length < count) {
    boxes.sort((first, second) => second.length - first.length);
    const box = boxes.shift();
    if (!box || box.length < 2) break;
    const ranges = [0, 1, 2].map((channel) => Math.max(...box.map((pixel) => pixel[channel] ?? 0)) - Math.min(...box.map((pixel) => pixel[channel] ?? 0)));
    const channel = ranges.indexOf(Math.max(...ranges));
    box.sort((first, second) => (first[channel] ?? 0) - (second[channel] ?? 0));
    const middle = Math.floor(box.length / 2);
    boxes = [...boxes, box.slice(0, middle), box.slice(middle)];
  }
  return boxes.map((box) => [0, 1, 2].map((channel) => box.reduce((total, pixel) => total + (pixel[channel] ?? 0), 0) / box.length) as Rgb);
};

// The image's main colours, darkest to lightest, as hex.
export const extractPalette = async (file: File, count: number): Promise<string[]> => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, FLUENT_PALETTE_SAMPLE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(bitmap.width * scale)), height: Math.max(1, Math.round(bitmap.height * scale)) });
  const context = canvas.getContext("2d");
  if (!context) return [];
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const pixels: Rgb[] = [];
  for (let index = 0; index < data.length; index += 4) if ((data[index + 3] ?? 0) > 128) pixels.push([data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0]);
  return medianCut(pixels, count).sort((first, second) => luminance(first) - luminance(second)).map(toHex);
};
