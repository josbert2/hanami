import { SHORT_ID_CHARS } from "../agents-constants";

export const shortId = (id: unknown) => String(id ?? "").slice(0, SHORT_ID_CHARS);
