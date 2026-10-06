import type { Attachment } from "../attachments-types";

export const attachmentFileUrl = (item: Attachment) => `/api/attachments/${encodeURIComponent(item.name)}/file`;
