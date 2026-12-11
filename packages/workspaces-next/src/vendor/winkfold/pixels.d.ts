import { PIXELS_AVATARS } from "./generated/pixels.js";
import { type AvatarBaseOptions, type ResolvedAvatar } from "./engine.js";
import { type AvatarProps } from "./react/avatar-renderer.js";
import { type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, PixelAvatarId } from "./generated/types.js";
export type PixelsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & {
    avatar?: PixelAvatarId | (string & {});
};
export type PixelsAvatarGroupProps = Omit<AvatarGroupProps, "variant">;
export declare const PixelsAvatar: import("react").ForwardRefExoticComponent<Omit<PixelsAvatarProps, "ref"> & import("react").RefAttributes<SVGSVGElement>>;
export declare const PixelsAvatarGroup: {
    ({ names, max, size, overlap, variant, colors, shape, motion, background, embedStyles, nonce, interactive, onMemberClick, ringColor, ringWidth, className, style, ...rest }: PixelsAvatarGroupProps): import("react").JSX.Element;
    displayName: string;
};
export default PixelsAvatar;
export declare const resolvePixelsAvatar: (options?: Omit<Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background">, "variant">) => ResolvedAvatar;
export declare const renderPixelsSvg: (options?: Omit<AvatarBaseOptions, "variant" | "reaction">) => string;
export declare const renderPixelsDataUri: (options?: Omit<AvatarBaseOptions, "variant" | "reaction">) => string;
export { PIXELS_AVATARS, PALETTES };
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, PaletteName, PixelAvatarId, ResolvedAvatar };
//# sourceMappingURL=pixels.d.ts.map