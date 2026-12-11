import { ALL_AVATARS, BLOCKS_AVATARS, BLOOM_AVATARS, DOODLES_AVATARS, PIXELS_AVATARS, PROFILES_AVATARS, PROFILES_BASE_RULES, PROFILES_REACTION_CSS, STAMPS_AVATARS } from "./generated/index.js";
import { buildAvatarCss, buildAvatarSvg, hashSeed, renderSvgFromPool, resolveFromPool, resolveShape, serializeBuiltSvg, toSvgDataUri, type AvatarBaseOptions, type AvatarStylesheetOptions, type BuiltAvatarSvg, type RenderAvatarSvgOptions, type ResolvedAvatar } from "./engine.js";
import { PALETTES, normalizeColor, pickContrastInk, pickStampInk, relativeLuminance, resolvePalette, tintColor, type PaletteName } from "./palettes.js";
import type { CompiledAvatar } from "./generated/types.js";
export type { AvatarId, AvatarMotion, AvatarPack, AvatarShape, AvatarVariant, BlockAvatarId, BloomAvatarId, CompiledAvatar, DoodleAvatarId, PixelAvatarId, ProfileAvatarId, ProfileReaction, StampAvatarId, } from "./generated/types.js";
export type { AvatarBaseOptions, AvatarStylesheetOptions, BuiltAvatarSvg, PaletteName, RenderAvatarSvgOptions, ResolvedAvatar };
export { ALL_AVATARS, BLOCKS_AVATARS, BLOOM_AVATARS, DOODLES_AVATARS, PALETTES, PIXELS_AVATARS, PROFILES_AVATARS, PROFILES_BASE_RULES, PROFILES_REACTION_CSS, STAMPS_AVATARS, buildAvatarCss, buildAvatarSvg, hashSeed, normalizeColor, pickContrastInk, pickStampInk, relativeLuminance, renderSvgFromPool, resolveFromPool, resolvePalette, resolveShape, serializeBuiltSvg, tintColor, toSvgDataUri, };
export declare const resolveAvatar: (options?: Pick<AvatarBaseOptions, "name" | "variant" | "avatar" | "colors" | "shape" | "square" | "background">) => ResolvedAvatar;
export declare const renderAvatarSvg: (options?: RenderAvatarSvgOptions) => string;
export declare const renderAvatarDataUri: (options?: RenderAvatarSvgOptions) => string;
export declare const buildAvatarStylesheet: (pool?: readonly CompiledAvatar[], options?: AvatarStylesheetOptions) => string;
//# sourceMappingURL=core.d.ts.map