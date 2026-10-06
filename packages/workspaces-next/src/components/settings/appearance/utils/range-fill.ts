import { PERCENT } from "../appearance-constants";

export const rangeFill = (value: number, min: number, max: number) => `${((value - min) / (max - min)) * PERCENT}%`;
