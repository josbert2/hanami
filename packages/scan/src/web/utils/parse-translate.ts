export interface TranslateOffset {
  x: number;
  y: number;
}

export const parseTranslate = (translate: string): TranslateOffset => {
  const [translateX = "0", translateY = "0"] = translate.split(" ");
  return { x: Number.parseFloat(translateX) || 0, y: Number.parseFloat(translateY) || 0 };
};
