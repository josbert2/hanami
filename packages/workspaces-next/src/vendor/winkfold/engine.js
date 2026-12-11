import { PROFILES_BASE_RULES } from "./generated/profile-reactions.js";
import { normalizeColor, pickContrastInk, pickStampInk, relativeLuminance, resolvePalette, solveStampHalftone, tintColor, } from "./palettes.js";
export const GROUP_MEMBER_STYLES = `[data-wf-member]:focus-within{z-index:1}` +
    `[data-wf-member]>svg:focus-visible{outline:2px solid currentColor;outline-offset:3px}` +
    `@media(hover:hover)and (pointer:fine){[data-wf-member]:hover{z-index:1}}` +
    `@media(hover:hover)and (pointer:fine)and (prefers-reduced-motion:no-preference){[data-wf-member][data-lift]>svg,[data-wf-member][data-lift]>img{transition:translate 160ms cubic-bezier(.23,1,.32,1)}[data-wf-member][data-lift]:hover>svg,[data-wf-member][data-lift]:hover>img{translate:0 -2px}}` +
    `@media(prefers-reduced-motion:no-preference){[data-wf-overflow-panel]{transform-origin:top right;transition:opacity 160ms cubic-bezier(.23,1,.32,1),transform 170ms cubic-bezier(.23,1,.32,1)}@starting-style{[data-wf-overflow-panel]:not([hidden]){opacity:0;transform:translateY(-4px) scale(.96)}}[data-wf-overflow-btn]{transition:transform 160ms cubic-bezier(.23,1,.32,1)}[data-wf-overflow-btn]:active{transform:scale(.97);transition-duration:90ms}}`;
export const REACTION_CYCLE = ["delight", "curious", "sleepy"];
export const REACTION_DURATIONS_MS = {
    delight: 1020,
    curious: 1140,
    sleepy: 1560,
};
export function shapeBorderRadius(shape, size) {
    if (shape === "square")
        return "0px";
    if (shape === "squircle")
        return typeof size === "number" ? `${Math.round(size * 0.24)}px` : "24%";
    return "9999px";
}
export function resolveAltText(alt, title, fallback) {
    return alt ?? (typeof title === "string" ? title : title === true ? fallback : "");
}
export function applyPointerTracking(el, pack, clientX, clientY) {
    const box = el.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0)
        return;
    const nx = Math.max(-1, Math.min(1, ((clientX - box.left) / box.width - 0.5) * 2));
    const ny = Math.max(-1, Math.min(1, ((clientY - box.top) / box.height - 0.5) * 2));
    if (!el.hasAttribute("data-wf-tracking"))
        el.setAttribute("data-wf-tracking", "true");
    if (pack === "blocks") {
        el.style.setProperty("--wf-eye-x", `${(nx * 7.5).toFixed(2)}px`);
        el.style.setProperty("--wf-eye-y", `${(ny * 6.5).toFixed(2)}px`);
    }
    else if (pack === "stamps") {
        const gx = `${Math.round(nx) * 4}px`;
        const gy = `${Math.round(ny * 0.75) * 4}px`;
        if (el.style.getPropertyValue("--wf-gx") !== gx)
            el.style.setProperty("--wf-gx", gx);
        if (el.style.getPropertyValue("--wf-gy") !== gy)
            el.style.setProperty("--wf-gy", gy);
    }
    else if (pack === "pixels") {
        el.style.setProperty("--wf-shift-x", `${(nx * 4.0).toFixed(2)}px`);
        el.style.setProperty("--wf-shift-y", `${(ny * 3.0).toFixed(2)}px`);
        el.style.setProperty("--wf-tilt", `${(nx * 4.5).toFixed(2)}deg`);
    }
    else {
        el.style.setProperty("--wf-shift-x", `${(nx * 2.4).toFixed(2)}px`);
        el.style.setProperty("--wf-shift-y", `${(ny * 2.0).toFixed(2)}px`);
        el.style.setProperty("--wf-tilt", `${(nx * 5.5).toFixed(2)}deg`);
    }
}
export function resetPointerTracking(el, pack) {
    el.removeAttribute("data-wf-tracking");
    if (pack === "blocks") {
        el.style.setProperty("--wf-eye-x", "0px");
        el.style.setProperty("--wf-eye-y", "0px");
    }
    else if (pack === "stamps") {
        el.style.setProperty("--wf-gx", "0px");
        el.style.setProperty("--wf-gy", "0px");
    }
    else {
        el.style.setProperty("--wf-shift-x", "0px");
        el.style.setProperty("--wf-shift-y", "0px");
        el.style.setProperty("--wf-tilt", "0deg");
    }
}
export function hashSeed(input) {
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}
const SAFE_COLOR_RE = /^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\([^<>;\"']+\)|[a-zA-Z]{3,24})$/;
const XML_SPECIAL_RE = /[&<>\"']/;
const ID_UNSAFE_RE = /[^a-zA-Z0-9_-]/g;
export function sanitizeCssColor(color) {
    if (!color)
        return undefined;
    const n = normalizeColor(color);
    if (n.length === 7 && n.charCodeAt(0) === 35) {
        let ok = true;
        for (let i = 1; i < 7; i++) {
            const c = n.charCodeAt(i);
            if (!((c >= 48 && c <= 57) || (c >= 65 && c <= 70))) {
                ok = false;
                break;
            }
        }
        if (ok)
            return n;
    }
    return SAFE_COLOR_RE.test(n) ? n : undefined;
}
export function escapeXml(value) {
    if (!XML_SPECIAL_RE.test(value))
        return value;
    return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
export function resolveShape(shape, square) {
    return shape ?? (square === true ? "square" : square === false ? "circle" : "auto");
}
const poolIndexCache = new WeakMap();
function getPoolIndex(pool) {
    let index = poolIndexCache.get(pool);
    if (index)
        return index;
    const byId = new Map();
    const bySlug = new Map();
    const buckets = { all: [], doodles: [], blocks: [], profiles: [], bloom: [], stamps: [], pixels: [] };
    for (let i = 0; i < pool.length; i++) {
        const entry = pool[i];
        const idLower = entry.id.toLowerCase();
        const slugLower = entry.slug.toLowerCase();
        byId.set(idLower, entry);
        if (!bySlug.has(slugLower))
            bySlug.set(slugLower, entry);
        buckets[entry.pack].push(entry);
        if (entry.pack !== "bloom" && entry.pack !== "stamps" && entry.pack !== "pixels")
            buckets.all.push(entry);
    }
    index = {
        byId,
        bySlug,
        byVariant: {
            all: buckets.all.length ? buckets.all : pool,
            doodles: buckets.doodles.length ? buckets.doodles : pool,
            blocks: buckets.blocks.length ? buckets.blocks : pool,
            profiles: buckets.profiles.length ? buckets.profiles : pool,
            bloom: buckets.bloom.length ? buckets.bloom : pool,
            stamps: buckets.stamps.length ? buckets.stamps : pool,
            pixels: buckets.pixels.length ? buckets.pixels : pool,
        },
    };
    poolIndexCache.set(pool, index);
    return index;
}
export function resolveFromPool(pool, options = {}) {
    if (!pool.length)
        throw new Error("Winkfold avatar pool is empty.");
    const index = getPoolIndex(pool);
    const seed = options.name?.trim() || "Winkfold";
    const shape = resolveShape(options.shape, options.square);
    let item;
    if (options.avatar) {
        item = index.byId.get(options.avatar) ?? index.bySlug.get(options.avatar);
        if (!item) {
            const q = options.avatar.trim().toLowerCase();
            item = index.byId.get(q) ?? index.bySlug.get(q);
        }
    }
    if (!item) {
        const list = index.byVariant[options.variant ?? "all"] ?? index.byVariant.all;
        item = list[hashSeed(seed) % list.length] ?? list[0];
    }
    const palette = resolvePalette(options.colors);
    const paletteColor = sanitizeCssColor(palette ? palette[hashSeed(`${seed}::wf-color`) % palette.length] : undefined);
    const backdropColor = sanitizeCssColor(options.background);
    let color = paletteColor ?? item.defaultBg;
    let inkColor = item.defaultInk;
    if (item.pack === "doodles") {
        inkColor = paletteColor ? pickContrastInk(paletteColor, item.defaultInk ?? "#22204F") : (item.defaultInk ?? "#22204F");
    }
    else if (item.pack === "profiles" && paletteColor) {
        const lum = relativeLuminance(paletteColor);
        color = lum !== null && lum < 0.16 ? tintColor(paletteColor, 0.42) : paletteColor;
    }
    else if (item.pack === "bloom") {
        inkColor = paletteColor ? pickContrastInk(paletteColor, item.defaultInk) : undefined;
    }
    else if (item.pack === "stamps") {
        inkColor = pickStampInk(color);
    }
    else if (item.pack === "pixels") {
        inkColor = paletteColor ? pickContrastInk(paletteColor, item.defaultInk ?? "#221E28") : (item.defaultInk ?? "#221E28");
    }
    const viewBox = shape === "auto" ? item.viewBox
        : item.pack === "profiles" ? "8 8 104 104"
            : item.pack === "bloom" ? "10 10 108 108"
                : item.viewBox;
    return { id: item.id, slug: item.slug, pack: item.pack, name: item.name, seed, shape, color, inkColor, backdropColor, viewBox, item };
}
const PACK_BASE_RULES = {
    doodles: "{R} [data-part]{transform-box:fill-box}",
    bloom: "{R} [data-part]{transform-box:fill-box}",
    stamps: "{R} [data-part]{transform-box:fill-box}",
    pixels: "{R} [data-part]{transform-box:fill-box;transform-origin:center}",
    blocks: "{R} .m-el{transform-box:fill-box;transform-origin:center}",
    profiles: PROFILES_BASE_RULES,
};
const POP_KEYFRAME_BLOCKS = "@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.06,.94)}70%{transform:scale(.98,1.03)}100%{transform:scale(1)}}";
const POP_KEYFRAME_FACE = "@keyframes wf-avatar-pop{0%{transform:scale(1)}35%{transform:scale(1.07,.93)}70%{transform:scale(.97,1.03)}100%{transform:scale(1)}}";
const STAMP_PRESS_KEYFRAMES = "@keyframes wf-st-press-open{0%,49%{opacity:0}50%,100%{opacity:1}}" +
    "@keyframes wf-st-press-closed{0%,49%{opacity:1}50%,100%{opacity:0}}" +
    "@keyframes wf-st-press-mouth{0%,20%{transform:translateY(0)}21%,57%{transform:translateY(4px)}58%,100%{transform:translateY(0)}}" +
    "@keyframes wf-st-press-ink{0%{opacity:.6}22%{opacity:.9}50%{opacity:1}78%{opacity:.78}100%{opacity:.6}}";
const stampsInteractiveCss = (sel) => `${sel}[data-wf-interactive="true"] [data-part="gaze"]{transform:translate(var(--wf-gx,0px),var(--wf-gy,0px));transition:transform 85ms steps(2,end)}` +
    `@media (prefers-reduced-motion:no-preference){` +
    `${sel}[data-wf-interactive="true"]:is(:hover,:focus-visible) [data-part="hover-lift"]{transform:translateY(-2px);transition:transform 100ms steps(1,end)}` +
    `${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-eyes"]{animation:wf-st-press-open 280ms steps(1,end) both}` +
    `${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-lids"]{animation:wf-st-press-closed 280ms steps(1,end) both}` +
    `${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="press-mouth"]{animation:wf-st-press-mouth 280ms steps(1,end) both}` +
    `${sel}[data-wf-interactive="true"][data-wf-pop="true"] [data-part="halftone"]{animation:wf-st-press-ink 280ms linear both}}`;
const blocksInteractiveCss = (sel) => `${sel}[data-wf-interactive="true"] .pupil-track{transform:translate(var(--wf-eye-x,0px),var(--wf-eye-y,0px));transition:transform 160ms cubic-bezier(.23,1,.32,1)}` +
    `${sel}[data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track{transition:transform 45ms linear}` +
    `${sel}[data-wf-interactive="true"][data-wf-tracking="true"] .pupil-track>*{animation-play-state:paused!important}` +
    `${sel}[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}`;
const faceInteractiveCss = (sel) => `${sel}[data-wf-interactive="true"] [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}` +
    `${sel}[data-wf-interactive="true"][data-wf-tracking="true"] [data-part="face"]{transition:transform 55ms linear}` +
    `${sel}[data-wf-interactive="true"][data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}`;
const pixelInteractiveCss = (sel) => {
    const active = `${sel}[data-wf-interactive="true"]:not([data-wf-motion="off"])`;
    const tracking = `${active}[data-wf-tracking="true"]`;
    return `@media (prefers-reduced-motion:no-preference){` +
        `${active} [data-part="face"]{transform-box:fill-box;transform-origin:center;transform:translate(var(--wf-shift-x,0px),var(--wf-shift-y,0px)) rotate(var(--wf-tilt,0deg));transition:transform 180ms cubic-bezier(.23,1,.32,1)}` +
        `${tracking} [data-part="face"]{transition:transform 55ms linear}` +
        `${active}[data-wf-pop="true"]{animation:wf-avatar-pop 280ms cubic-bezier(.23,1,.32,1)}}`;
};
const cssCache = new WeakMap();
export function buildAvatarCss(item, motion, interactive, reaction, profileReactionCss) {
    const hasReaction = Boolean(reaction);
    const hasProfileCss = Boolean(profileReactionCss);
    const motionCode = motion === "auto" ? 0 : motion === "hover" ? 1 : motion === "always" ? 2 : 3;
    const slot = (motionCode << 3) | (interactive ? 4 : 0) | (hasReaction ? 2 : 0) | (hasProfileCss ? 1 : 0);
    let entry = cssCache.get(item);
    if (entry?.slots[slot] !== undefined && (!hasProfileCss || entry.profileCss === profileReactionCss)) {
        return entry.slots[slot];
    }
    const rootSel = `[data-wf-id="${item.id}"]`;
    const parts = [];
    if (motion !== "off" || interactive || hasReaction) {
        const base = PACK_BASE_RULES[item.pack] + (item.baseRules ?? "");
        if (base)
            parts.push(base.replaceAll("{R}", rootSel));
    }
    if (motion === "always") {
        parts.push(item.animRules.replaceAll("{S}", `${rootSel}[data-wf-motion="always"]`), item.keyframes);
    }
    else if (motion === "auto" || motion === "hover") {
        const sel = motion === "auto"
            ? `${rootSel}[data-wf-motion="auto"]`
            : `${rootSel}[data-wf-motion="hover"]:is(:hover,:focus-visible,[data-wf-active="true"])`;
        parts.push(`@media (prefers-reduced-motion:no-preference){${item.animRules.replaceAll("{S}", sel)}${item.keyframes}}`);
    }
    if (interactive) {
        parts.push(`${rootSel}[data-wf-interactive="true"]:focus-visible{outline:2px solid currentColor;outline-offset:3px}`);
        if (item.pack === "blocks")
            parts.push(blocksInteractiveCss(rootSel) + POP_KEYFRAME_BLOCKS);
        else if (item.pack === "doodles" || item.pack === "bloom")
            parts.push(faceInteractiveCss(rootSel) + POP_KEYFRAME_FACE);
        else if (item.pack === "stamps")
            parts.push(stampsInteractiveCss(rootSel) + STAMP_PRESS_KEYFRAMES);
        else if (item.pack === "pixels" && motion !== "off")
            parts.push(pixelInteractiveCss(rootSel) + POP_KEYFRAME_BLOCKS);
    }
    if (item.pack === "profiles" && (interactive || hasReaction) && profileReactionCss) {
        parts.push(motion === "always" ? profileReactionCss : `@media (prefers-reduced-motion:no-preference){${profileReactionCss}}`);
    }
    const css = parts.join("");
    if (!entry) {
        entry = { slots: new Array(32) };
        cssCache.set(item, entry);
    }
    if (hasProfileCss)
        entry.profileCss = profileReactionCss;
    entry.slots[slot] = css;
    return css;
}
const TOKEN_RE = /__(BLOB|BG|SKIN|INK|RX|CLIP|CLIP_SHAPE|ART_ID|FRAMED_FILL|HALFTONE|CONTOUR)__/g;
const TOKEN_IDS = { BLOB: 0, BG: 1, SKIN: 2, INK: 3, RX: 4, CLIP: 5, CLIP_SHAPE: 6, ART_ID: 7, FRAMED_FILL: 8, HALFTONE: 9, CONTOUR: 10 };
function buildStampAutoPath(isSmall) {
    const min = 4, max = 124, ch = isSmall ? 4 : 3, r = isSmall ? 7.2 : 6;
    const topX = isSmall ? [32, 64, 96] : [28, 52, 76, 100];
    const sideY = isSmall ? [44, 84] : [40, 64, 88];
    let d = `M${min + ch} ${min}`;
    for (const cx of topX)
        d += `L${+(cx - r).toFixed(1)} ${min}A${r} ${r} 0 0 0 ${+(cx + r).toFixed(1)} ${min}`;
    d += `L${max - ch} ${min}L${max} ${min + ch}`;
    for (const cy of sideY)
        d += `L${max} ${+(cy - r).toFixed(1)}A${r} ${r} 0 0 0 ${max} ${+(cy + r).toFixed(1)}`;
    d += `L${max} ${max - ch}L${max - ch} ${max}`;
    for (let i = topX.length - 1; i >= 0; i--) {
        const cx = topX[i];
        d += `L${+(cx + r).toFixed(1)} ${max}A${r} ${r} 0 0 0 ${+(cx - r).toFixed(1)} ${max}`;
    }
    d += `L${min + ch} ${max}L${min} ${max - ch}`;
    for (let i = sideY.length - 1; i >= 0; i--) {
        const cy = sideY[i];
        d += `L${min} ${+(cy + r).toFixed(1)}A${r} ${r} 0 0 0 ${min} ${+(cy - r).toFixed(1)}`;
    }
    return `${d}L${min} ${min + ch}Z`;
}
function buildStampCirclePath(isSmall) {
    const cx = 64, cy = 64, R = 64;
    const rx = isSmall ? 7.8 : 6.4;
    const ry = isSmall ? 10.2 : 6.8;
    const dTheta = 2 * Math.asin(rx / (2 * R));
    const pt = (ang) => `${+(cx + R * Math.cos(ang)).toFixed(1)} ${+(cy + R * Math.sin(ang)).toFixed(1)}`;
    const angles = [66, 90, 114].map((deg) => (deg * Math.PI) / 180);
    let d = `M64 0`;
    for (const a of angles)
        d += `A${R} ${R} 0 0 1 ${pt(a - dTheta)}A${rx} ${ry} 0 0 0 ${pt(a + dTheta)}`;
    return `${d}A${R} ${R} 0 0 1 64 0Z`;
}
function buildStampBoxPath(rx, isSmall) {
    const bxr = isSmall ? 7.8 : 6.4;
    const byr = isSmall ? 10.2 : 6.8;
    let d = rx > 0
        ? `M${rx} 0H${128 - rx}Q128 0 128 ${rx}V${128 - rx}Q128 128 ${128 - rx} 128`
        : `M0 0H128V128`;
    for (const bx of [88, 64, 40])
        d += `L${+(bx + bxr).toFixed(1)} 128A${bxr} ${byr} 0 0 0 ${+(bx - bxr).toFixed(1)} 128`;
    return d + (rx > 0 ? `H${rx}Q0 128 0 ${128 - rx}V${rx}Q0 0 ${rx} 0Z` : `H0V0Z`);
}
const STAMP_PATHS = {
    auto: buildStampAutoPath(false),
    auto24: buildStampAutoPath(true),
    circle: buildStampCirclePath(false),
    circle24: buildStampCirclePath(true),
    squircle: buildStampBoxPath(30, false),
    squircle24: buildStampBoxPath(30, true),
    square: buildStampBoxPath(0, false),
    square24: buildStampBoxPath(0, true),
};
const STAMP_HALFTONE_ROWS = [
    { y: 94, r: 1.5, xs: [94, 104], idx: 0 },
    { y: 102, r: 2, xs: [79, 89, 99, 109], idx: 1 },
    { y: 110, r: 2.5, xs: [74, 84, 94, 104], idx: 2 },
];
function buildStampHalftone(bgColor, shape, isSmall) {
    if (isSmall)
        return "";
    const { shadeFill, peakAlpha } = solveStampHalftone(bgColor);
    let markup = "";
    for (const row of STAMP_HALFTONE_ROWS) {
        const alpha = peakAlpha[row.idx];
        if (alpha <= 0)
            continue;
        let d = "";
        for (const cx of row.xs) {
            if (shape !== "auto" && row.y >= 110 && cx <= 90)
                continue;
            const ok = shape === "circle" ? Math.hypot(cx - 64, row.y - 64) + row.r <= 59 && row.y <= 112
                : shape === "squircle" ? cx + row.r <= 116 && row.y + row.r <= 114
                    : shape === "square" ? cx + row.r <= 122 && row.y + row.r <= 114
                        : cx + row.r <= 114 && row.y + row.r <= 114;
            if (!ok)
                continue;
            const x0 = +(cx - row.r).toFixed(1), d2 = +(row.r * 2).toFixed(1);
            d += `M${x0} ${row.y}a${row.r} ${row.r} 0 1 0 ${d2} 0a${row.r} ${row.r} 0 1 0 ${-d2} 0`;
        }
        if (d)
            markup += `<path d="${d}" opacity="${alpha}"/>`;
    }
    return markup ? `<g data-part="halftone" fill="${shadeFill}" opacity="0.6">${markup}</g>` : "";
}
function collectUniqueKeyframes(raw, seen, out) {
    let i = 0;
    while (i < raw.length) {
        const start = raw.indexOf("@keyframes", i);
        if (start === -1)
            break;
        const open = raw.indexOf("{", start);
        if (open === -1)
            break;
        let depth = 0, end = raw.length - 1;
        for (let j = open; j < raw.length; j++) {
            if (raw[j] === "{")
                depth++;
            else if (raw[j] === "}" && --depth === 0) {
                end = j;
                break;
            }
        }
        const block = raw.slice(start, end + 1);
        if (!seen.has(block)) {
            seen.add(block);
            out.push(block);
        }
        i = end + 1;
    }
}
const bodyTemplateCache = new WeakMap();
const BLOOM_STOP_RE = /stop-color="(#[\da-f]{6})"(?: stop-opacity="([\d.]+)")?/gi;
function compileTemplate(markup) {
    const parts = [];
    const tokens = [];
    let last = 0;
    TOKEN_RE.lastIndex = 0;
    let m;
    while ((m = TOKEN_RE.exec(markup)) !== null) {
        parts.push(markup.slice(last, m.index));
        tokens.push(TOKEN_IDS[m[1]]);
        last = m.index + m[0].length;
    }
    parts.push(markup.slice(last));
    return { parts, tokens };
}
function recolorBloomStops(markup) {
    return markup.replace(BLOOM_STOP_RE, (_, original, opacity) => {
        const lightness = relativeLuminance(original) ?? 0.42;
        const stopOpacity = Number(opacity ?? 1) * (0.12 + 0.35 * Math.abs(lightness - 0.42));
        return `stop-color="${lightness >= 0.42 ? "#FFFFFF" : "#000000"}" stop-opacity="${+stopOpacity.toFixed(3)}"`;
    });
}
function getBodyVariants(item) {
    let v = bodyTemplateCache.get(item);
    if (v)
        return v;
    const base = compileTemplate(item.body);
    let framedCircle;
    let framedBox;
    let bloomRecolored;
    if (item.pack === "profiles" && (item.hideHeadwearOnFramed || item.framedHair)) {
        const circleSrc = item.hideHeadwearOnFramed ? item.body.replace(/<g data-layer="headwear">[\s\S]*?<\/g>/, "") : item.body;
        if (item.hideHeadwearOnFramed)
            framedCircle = compileTemplate(circleSrc);
        const boxSrc = item.framedHair ? circleSrc.replace(/<g data-layer="hair">[\s\S]*?<\/g>/, `<g data-layer="hair">${item.framedHair}</g>`) : circleSrc;
        framedBox = boxSrc === circleSrc ? framedCircle : compileTemplate(boxSrc);
    }
    else if (item.pack === "bloom") {
        bloomRecolored = compileTemplate(recolorBloomStops(item.body));
    }
    v = { base, framedCircle, framedBox, bloomRecolored };
    bodyTemplateCache.set(item, v);
    return v;
}
function renderTemplate(tpl, values) {
    let out = tpl.parts[0];
    for (let i = 0; i < tpl.tokens.length; i++)
        out += values[tpl.tokens[i]] + tpl.parts[i + 1];
    return out;
}
export function buildAvatarStylesheet(pool, options = {}) {
    const motions = new Set(options.motions ?? ["auto", "hover", "always"]);
    const interactive = options.interactive ?? true;
    const hasAlways = motions.has("always");
    const hasAuto = motions.has("auto");
    const hasHover = motions.has("hover");
    const wantsAnim = hasAlways || hasAuto || hasHover;
    const motionParts = [];
    if (hasAuto)
        motionParts.push('[data-wf-motion="auto"]');
    if (hasAlways)
        motionParts.push('[data-wf-motion="always"]');
    if (hasHover)
        motionParts.push('[data-wf-motion="hover"]:is(:hover,:focus-visible,[data-wf-active="true"])');
    const motionSel = motionParts.length === 1 ? motionParts[0] : `:is(${motionParts.join(",")})`;
    const parts = [
        `winkfold-avatar{display:inline-block;line-height:0;vertical-align:middle}winkfold-avatar>svg{display:block}`,
    ];
    const animBlocks = [];
    const keyframes = [];
    const seenKeyframes = new Set();
    const packs = new Set();
    for (const item of pool) {
        if (!packs.has(item.pack)) {
            const pr = PACK_BASE_RULES[item.pack].replaceAll("{R}", `[data-wf-pack="${item.pack}"]`);
            if (pr)
                parts.push(pr);
            packs.add(item.pack);
        }
        const rootSel = `[data-wf-id="${item.id}"]`;
        if (item.baseRules)
            parts.push(item.baseRules.replaceAll("{R}", rootSel));
        if (wantsAnim && item.keyframes)
            collectUniqueKeyframes(item.keyframes, seenKeyframes, keyframes);
        if (wantsAnim && item.animRules) {
            animBlocks.push(`&${rootSel}{${item.animRules.replaceAll("{S} ", "")}}`);
        }
    }
    if (keyframes.length)
        parts.push(keyframes.join(""));
    if (animBlocks.length) {
        const nested = `${motionSel}{${animBlocks.join("")}}`;
        parts.push(hasAlways ? nested : `@media (prefers-reduced-motion:no-preference){${nested}}`);
    }
    if (interactive) {
        parts.push(`[data-wf-interactive="true"]{cursor:pointer}[data-wf-interactive="true"]:focus-visible{outline:2px solid currentColor;outline-offset:3px}`);
        parts.push(GROUP_MEMBER_STYLES);
        if (packs.has("blocks"))
            parts.push(blocksInteractiveCss('[data-wf-pack="blocks"]'));
        if (packs.has("doodles") || packs.has("bloom")) {
            const sel = packs.has("doodles") && packs.has("bloom")
                ? ':is([data-wf-pack="doodles"],[data-wf-pack="bloom"])'
                : packs.has("doodles") ? '[data-wf-pack="doodles"]' : '[data-wf-pack="bloom"]';
            parts.push(faceInteractiveCss(sel));
        }
        if (packs.has("pixels"))
            parts.push(pixelInteractiveCss('[data-wf-pack="pixels"]'));
        if (packs.has("blocks") || packs.has("doodles") || packs.has("bloom") || packs.has("pixels"))
            parts.push(POP_KEYFRAME_BLOCKS);
        if (packs.has("stamps"))
            parts.push(stampsInteractiveCss('[data-wf-pack="stamps"]') + STAMP_PRESS_KEYFRAMES);
        if (packs.has("profiles") && options.profileReactionCss) {
            parts.push(hasAlways
                ? options.profileReactionCss
                : `@media (prefers-reduced-motion:no-preference){${options.profileReactionCss}}`);
        }
    }
    if (hasAlways && (hasAuto || hasHover || (interactive && packs.has("profiles") && options.profileReactionCss))) {
        parts.push(`@media (prefers-reduced-motion:reduce){[data-wf-id]:not([data-wf-motion="always"]) *{animation:none!important}}`);
    }
    return parts.join("");
}
const wrapClip = (id, shapeEl, inner) => `<defs><clipPath id="${id}">${shapeEl}</clipPath></defs><g clip-path="url(#${id})">${inner}</g>`;
export function buildAvatarSvg(pool, options = {}, profileReactionCss, embedStyles = true) {
    const resolved = resolveFromPool(pool, options);
    const { item, shape, color, inkColor, backdropColor } = resolved;
    const motion = options.motion ?? "auto";
    const interactive = Boolean(options.interactive);
    const reaction = item.pack === "profiles" ? (options.reaction ?? null) : null;
    const isBoxFramed = shape === "squircle" || shape === "square";
    const uniqueToken = options.idPrefix
        ? options.idPrefix.replace(ID_UNSAFE_RE, "")
        : `wf-${hashSeed(`${item.id}:${resolved.seed}:${shape}:${color}`).toString(36)}`;
    const frameClipId = `${uniqueToken}-frame`;
    const blobMarkup = item.pack === "doodles" && shape === "auto" && item.blobPath
        ? `<path fill="${color}" d="${item.blobPath}"/>`
        : "";
    const isStampSmall = item.pack === "stamps" && typeof options.size === "number" && options.size <= 28;
    let clipShape = item.defaultClip ?? '<circle cx="60" cy="60" r="52"/>';
    if (item.pack === "profiles" && shape !== "auto") {
        if (item.clipTopY !== undefined) {
            if (isBoxFramed)
                clipShape = `<rect x="8" y="${item.clipTopY}" width="104" height="${+(112 - item.clipTopY).toFixed(2)}"/>`;
        }
        else if (shape === "squircle")
            clipShape = '<rect x="8" y="8" width="104" height="104" rx="25"/>';
        else if (shape === "square")
            clipShape = '<rect x="8" y="8" width="104" height="104"/>';
    }
    else if (item.pack === "bloom") {
        clipShape = shape === "circle" ? '<circle cx="64" cy="64" r="54"/>'
            : shape === "squircle" ? '<rect x="10" y="10" width="108" height="108" rx="26"/>'
                : shape === "square" ? '<rect x="10" y="10" width="108" height="108"/>'
                    : (item.defaultClip ?? '<circle cx="64" cy="64" r="54"/>');
    }
    else if (item.pack === "stamps") {
        const pathKey = `${shape}${isStampSmall ? "24" : ""}`;
        clipShape = `<path id="${uniqueToken}-s" d="${STAMP_PATHS[pathKey]}"/>`;
    }
    else if (item.pack === "pixels") {
        const [bx, by, bw, bh, cx, cy, r] = item.pixelHead ?? [24, 32, 112, 112, 80, 88, 56];
        clipShape = shape === "circle" ? `<circle cx="${cx}" cy="${cy}" r="${r}"/>`
            : shape === "squircle" ? `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="28"/>`
                : shape === "square" ? `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}"/>`
                    : (item.defaultClip ?? `<circle cx="${cx}" cy="${cy}" r="${r}"/>`);
    }
    let stampHalftone = "";
    let stampContour = "";
    if (item.pack === "stamps") {
        stampHalftone = buildStampHalftone(color, shape, isStampSmall);
        const bgLum = relativeLuminance(color);
        if (bgLum !== null && (bgLum > 0.78 || bgLum < 0.04)) {
            stampContour = `<use href="#${uniqueToken}-s" fill="none" stroke="${inkColor ?? item.defaultInk ?? "#141418"}" stroke-opacity="0.22" stroke-width="${isStampSmall ? 5 : 2}"/>`;
        }
    }
    const variants = getBodyVariants(item);
    const tpl = item.pack === "profiles" && shape !== "auto"
        ? (isBoxFramed ? variants.framedBox ?? variants.base : variants.framedCircle ?? variants.base)
        : item.pack === "bloom" && inkColor && variants.bloomRecolored
            ? variants.bloomRecolored
            : variants.base;
    const body = renderTemplate(tpl, [
        blobMarkup,
        color,
        color,
        inkColor ?? item.defaultInk ?? "#22204F",
        shape === "auto" ? "26" : "0",
        `${uniqueToken}-head`,
        clipShape,
        uniqueToken,
        item.pack === "pixels"
            ? (isBoxFramed
                ? (() => { const [bx, by, bw, bh] = item.pixelHead ?? [24, 32, 112, 112]; return `<rect x="${bx}" y="${by + bh - 8}" width="${bw}" height="8" fill="#000000" fill-opacity="0.14"/>`; })()
                : (item.framedFill ?? ""))
            : (isBoxFramed && item.framedFill ? item.framedFill : ""),
        stampHalftone,
        stampContour,
    ]);
    let innerMarkup = body;
    if (item.pack === "doodles") {
        if (shape === "auto") {
            if (backdropColor)
                innerMarkup = `<circle cx="50" cy="50" r="50" fill="${backdropColor}"/><g transform="translate(7 7) scale(0.86)">${body}</g>`;
        }
        else {
            const shapeEl = shape === "circle" ? '<circle cx="50" cy="50" r="50"/>' : shape === "squircle" ? '<rect x="0" y="0" width="100" height="100" rx="24"/>' : '<rect x="0" y="0" width="100" height="100"/>';
            innerMarkup = wrapClip(frameClipId, shapeEl, `<rect x="0" y="0" width="100" height="100" fill="${color}"/><g transform="translate(-5 -5) scale(1.1)">${body}</g>`);
        }
    }
    else if (item.pack === "blocks" && (shape === "circle" || shape === "squircle")) {
        innerMarkup = wrapClip(frameClipId, shape === "circle" ? '<circle cx="100" cy="100" r="100"/>' : '<rect x="0" y="0" width="200" height="200" rx="48"/>', body);
    }
    else if (item.pack === "profiles") {
        if (shape === "auto") {
            if (backdropColor)
                innerMarkup = `<circle cx="60" cy="60" r="56" fill="${backdropColor}"/>${body}`;
        }
        else {
            const shapeEl = shape === "circle" ? '<circle cx="60" cy="60" r="52"/>' : shape === "squircle" ? '<rect x="8" y="8" width="104" height="104" rx="25"/>' : '<rect x="8" y="8" width="104" height="104"/>';
            const fill = backdropColor || item.topFill;
            innerMarkup = wrapClip(frameClipId, shapeEl, `${fill ? `<rect x="8" y="8" width="104" height="104" fill="${fill}"/>` : ""}${body}${item.framedOverlay ?? ""}`);
        }
    }
    else if (item.pack === "bloom" && backdropColor) {
        innerMarkup = shape === "auto"
            ? `<circle cx="64" cy="64" r="64" fill="${backdropColor}"/>${body}`
            : wrapClip(frameClipId, clipShape, `<rect x="10" y="10" width="108" height="108" fill="${backdropColor}"/>${body}`);
    }
    else if (item.pack === "stamps" && backdropColor) {
        if (shape === "auto") {
            innerMarkup = `<rect width="128" height="128" fill="${backdropColor}"/>${body}`;
        }
        else {
            const frameShape = shape === "circle" ? '<circle cx="64" cy="64" r="64"/>'
                : shape === "squircle" ? '<rect width="128" height="128" rx="30"/>'
                    : '<rect width="128" height="128"/>';
            innerMarkup = wrapClip(frameClipId, frameShape, `<rect width="128" height="128" fill="${backdropColor}"/>${body}`);
        }
    }
    else if (item.pack === "pixels" && backdropColor) {
        const bgEl = shape === "squircle" ? `<rect width="160" height="160" rx="38" fill="${backdropColor}"/>`
            : shape === "square" ? `<rect width="160" height="160" fill="${backdropColor}"/>`
                : `<circle cx="80" cy="80" r="80" fill="${backdropColor}"/>`;
        innerMarkup = `${bgEl}${body}`;
    }
    const dataAttributes = {
        "data-wf-id": item.id,
        "data-wf-pack": item.pack,
        "data-wf-motion": motion,
        "data-wf-shape": shape,
        ...(interactive ? { "data-wf-interactive": "true" } : {}),
        ...(reaction ? { "data-pa-reaction": reaction } : {}),
    };
    const titleText = typeof options.title === "string"
        ? options.title.trim() || undefined
        : options.title === true ? options.name?.trim() || item.name : undefined;
    return {
        resolved,
        viewBox: resolved.viewBox,
        rootClass: item.rootClass,
        dataAttributes,
        css: embedStyles ? buildAvatarCss(item, motion, interactive, reaction, profileReactionCss) : "",
        innerMarkup,
        titleText,
    };
}
export function serializeBuiltSvg(built, size = 40, nonce) {
    const sizeAttr = typeof size === "number" ? String(size) : escapeXml(String(size));
    const titleAttr = built.titleText ? ` role="img" aria-label="${escapeXml(built.titleText)}"` : ' aria-hidden="true"';
    const classAttr = built.rootClass ? ` class="${built.rootClass}"` : "";
    let dataStr = "";
    for (const [k, v] of Object.entries(built.dataAttributes))
        dataStr += ` ${k}="${escapeXml(v)}"`;
    const titleTag = built.titleText ? `<title>${escapeXml(built.titleText)}</title>` : "";
    const nonceAttr = nonce ? ` nonce="${escapeXml(nonce)}"` : "";
    const styleTag = built.css ? `<style${nonceAttr}>${built.css}</style>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${built.viewBox}" width="${sizeAttr}" height="${sizeAttr}" fill="none"${titleAttr}${classAttr}${dataStr}>${titleTag}${styleTag}${built.innerMarkup}</svg>`;
}
export function renderSvgFromPool(pool, options = {}, profileReactionCss) {
    return serializeBuiltSvg(buildAvatarSvg(pool, options, profileReactionCss, options.embedStyles ?? true), options.size, options.nonce);
}
export function toSvgDataUri(svgMarkup) {
    return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}
