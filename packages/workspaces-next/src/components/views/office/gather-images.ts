// The Gather Town furniture and characters (the community asset bank, kept outside the repo and served at /gather/;
// see tools/gather-catalog.mjs). Each image is loaded once; while it loads, or if the bank is missing, the office
// draws without it (the hand-drawn pixel furniture in Salas).
const images = new Map<string, HTMLImageElement>();
const loads = new Map<string, Promise<HTMLImageElement | null>>();

export const gatherUrl = (file: string) =>
  `/gather/${file.split("/").map(encodeURIComponent).join("/")}`;

export const gatherImage = (file: string) => images.get(file);

export const loadGatherImage = (file: string) => {
  const existing = loads.get(file);
  if (existing) return existing;
  const loading = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => {
      images.set(file, image);
      resolve(image);
    };
    image.onerror = () => resolve(null);
    image.src = gatherUrl(file);
  });
  loads.set(file, loading);
  return loading;
};
