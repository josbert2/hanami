import { CAPTURE_PROTOCOL_ORIGIN } from "@/constants";

export const frameUrl = (index: number) => `${CAPTURE_PROTOCOL_ORIGIN}/frame/${index}?t=${Date.now()}`;
