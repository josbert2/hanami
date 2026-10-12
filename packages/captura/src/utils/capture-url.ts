import { CAPTURE_PROTOCOL_ORIGIN } from "@/constants";

export const captureUrl = (id: string, version: number | string = 0) => `${CAPTURE_PROTOCOL_ORIGIN}/capture/${encodeURIComponent(id)}?v=${version}`;
