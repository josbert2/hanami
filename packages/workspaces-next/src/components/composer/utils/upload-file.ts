import { UPLOAD_PROGRESS_CAP_PERCENT } from "../composer-constants";

interface UploadCallbacks {
  onProgress: (percent: number) => void;
  onDone: (path: string) => void;
  onError: () => void;
}

const uploadedPath = (responseText: string) => {
  try {
    const parsed: unknown = JSON.parse(responseText);
    return typeof parsed === "object" && parsed !== null && "path" in parsed && typeof parsed.path === "string" ? parsed.path : null;
  } catch {
    return null;
  }
};

// XMLHttpRequest instead of fetch: it is the only one that reports upload progress.
export const uploadFile = (file: File, { onProgress, onDone, onError }: UploadCallbacks) => {
  const request = new XMLHttpRequest();
  request.open("POST", `/api/uploads?name=${encodeURIComponent(file.name || "archivo")}`);
  request.upload.onprogress = (event) => {
    if (event.lengthComputable) onProgress(Math.min(UPLOAD_PROGRESS_CAP_PERCENT, Math.round((event.loaded / event.total) * 100)));
  };
  request.onload = () => {
    const path = request.status === 200 ? uploadedPath(request.responseText) : null;
    if (path) onDone(path);
    else onError();
  };
  request.onerror = onError;
  request.send(file);
};
