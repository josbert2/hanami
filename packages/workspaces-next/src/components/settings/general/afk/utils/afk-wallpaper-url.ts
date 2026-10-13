// A wallpaper's id is its path in the fondos folder ("Minecraft/cerezos-lago.mp4"): each segment encoded, the slash kept.
const encodePath = (id: string) => id.split("/").map(encodeURIComponent).join("/");

export const afkWallpaperUrl = (id: string) => `/api/afk/fondos/${encodePath(id)}`;
export const afkWallpaperPosterUrl = (id: string) => `/api/afk/fondos/miniatura/${encodePath(id)}`;
