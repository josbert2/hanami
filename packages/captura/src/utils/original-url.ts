import { CAPTURE_PROTOCOL_ORIGIN } from "@/constants";

export const originalUrl = (id: string) => `${CAPTURE_PROTOCOL_ORIGIN}/original/${encodeURIComponent(id)}`;
