import { STAMPS_AVATARS } from "./generated/stamps.js";
import { type AvatarBaseOptions, type ResolvedAvatar } from "./engine.js";
import { type AvatarProps } from "./react/avatar-renderer.js";
import { type AvatarGroupItem, type AvatarGroupProps } from "./react/avatar-group.js";
import { PALETTES, type PaletteName } from "./palettes.js";
import type { AvatarMotion, AvatarShape, CompiledAvatar, StampAvatarId } from "./generated/types.js";
export type StampsAvatarProps = Omit<AvatarProps, "variant" | "reaction" | "onReaction"> & {
    avatar?: StampAvatarId | (string & {});
};
export type StampsAvatarGroupProps = Omit<AvatarGroupProps, "variant">;
export declare const StampsAvatar: import("react").ForwardRefExoticComponent<Omit<StampsAvatarProps, "ref"> & import("react").RefAttributes<SVGSVGElement>>;
export declare const StampsAvatarGroup: {
    ({ names, max, size, overlap, variant, colors, shape, motion, background, embedStyles, nonce, interactive, onMemberClick, ringColor, ringWidth, className, style, ...rest }: StampsAvatarGroupProps): import("react").JSX.Element;
    displayName: string;
};
export default StampsAvatar;
export declare const resolveStampsAvatar: (options?: Omit<Pick<AvatarBaseOptions, "name" | "avatar" | "colors" | "shape" | "square" | "background">, "variant">) => ResolvedAvatar;
export declare const renderStampsSvg: (options?: Omit<AvatarBaseOptions, "variant" | "reaction">) => string;
export declare const renderStampsDataUri: (options?: Omit<AvatarBaseOptions, "variant" | "reaction">) => string;
export { STAMPS_AVATARS, PALETTES };
export type { AvatarGroupItem, AvatarMotion, AvatarShape, CompiledAvatar, PaletteName, ResolvedAvatar, StampAvatarId };
//# sourceMappingURL=stamps.d.ts.map