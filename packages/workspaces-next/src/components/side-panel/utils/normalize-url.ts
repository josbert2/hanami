export const normalizeUrl = (url: string) => (/^https?:\/\//.test(url) ? url : `http://${url}`);
