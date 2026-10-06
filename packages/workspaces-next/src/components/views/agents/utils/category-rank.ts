import { CATEGORY_ORDER, UNKNOWN_CATEGORY_RANK } from "../agents-constants";

export const categoryRank = (category: string) =>
  CATEGORY_ORDER.indexOf(category) + 1 || UNKNOWN_CATEGORY_RANK;
