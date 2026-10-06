import { PIXEL_LOADERS, PRO_LOADERS } from "@/components/settings/appearance/appearance-constants";

export const loaderOptions = () => [...PIXEL_LOADERS, ...PRO_LOADERS, ...(window.LensDotMatrix?.loaders ?? [])];

export const loaderTitle = (loaderId: string) => (loaderId === "none" ? "Ninguno" : (loaderOptions().find((option) => option.id === loaderId)?.title ?? loaderId));
