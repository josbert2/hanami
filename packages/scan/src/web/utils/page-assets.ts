import { PAGE_SCAN_ELEMENT_LIMIT } from "~web/constants";
import { parseColor } from "./color";

export interface PageAsset {
  url: string;
  name: string;
}

export interface PageColor {
  value: string;
  count: number;
}

const CSS_URL_PATTERN = /url\(["']?([^"')]+)["']?\)/g;
const COLOR_PROPERTIES = ["color", "background-color", "border-top-color", "fill", "stroke"];

const getScannableElements = () =>
  Array.from(document.body.querySelectorAll("*"))
    .filter((element) => !element.closest("#react-scan-root"))
    .slice(0, PAGE_SCAN_ELEMENT_LIMIT);

const getAssetName = (url: string) => {
  if (url.startsWith("data:")) return url.slice(0, url.indexOf(";")).replace("data:", "");
  const pathName = url.split(/[?#]/)[0] ?? url;
  return decodeURIComponent(pathName.slice(pathName.lastIndexOf("/") + 1)) || url;
};

const toAbsoluteUrl = (url: string) => {
  try {
    return new URL(url, document.baseURI).href;
  } catch {
    return url;
  }
};

export const collectPageAssets = (): Array<PageAsset> => {
  const urls = new Set<string>();
  for (const element of getScannableElements()) {
    if (element instanceof HTMLImageElement && (element.currentSrc || element.src)) {
      urls.add(toAbsoluteUrl(element.currentSrc || element.src));
    }
    if (element instanceof HTMLVideoElement && element.poster) urls.add(toAbsoluteUrl(element.poster));
    if (element instanceof SVGSVGElement && !element.parentElement?.closest("svg")) {
      const markup = new XMLSerializer().serializeToString(element);
      urls.add(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
    }
    const backgroundImage = getComputedStyle(element).backgroundImage;
    if (backgroundImage === "none") continue;
    for (const match of backgroundImage.matchAll(CSS_URL_PATTERN)) {
      if (match[1]) urls.add(toAbsoluteUrl(match[1]));
    }
  }
  return Array.from(urls, (url) => ({ url, name: getAssetName(url) }));
};

export const collectPageColors = (): Array<PageColor> => {
  const colorCounts = new Map<string, number>();
  for (const element of getScannableElements()) {
    const computedStyle = getComputedStyle(element);
    for (const property of COLOR_PROPERTIES) {
      const value = computedStyle.getPropertyValue(property);
      colorCounts.set(value, (colorCounts.get(value) ?? 0) + 1);
    }
  }
  return Array.from(colorCounts, ([value, count]) => ({ value, count }))
    .filter((pageColor) => {
      const rgba = parseColor(pageColor.value);
      return rgba !== null && rgba.alpha > 0;
    })
    .sort((first, second) => second.count - first.count);
};
