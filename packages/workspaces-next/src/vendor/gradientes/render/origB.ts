// @ts-nocheck
/**
 * Port literal del lote B de renderers del Gradient Builder original (feralui.dev/gradients):
 * PIXEL, GLASSY→GLASS, CUBE→BLOCKS, BEEHIVE, BALLS, GLINT, MIST, SKYLINE, IOS, ARCH,
 * CNOISE→NOISE, AIR→MESH, LINEAR, CIRCLE→RADIAL y ANGULAR→CONIC.
 *
 * La primera parte es el código del bundle original transcrito tal cual (mismos nombres
 * minificados, constantes y fórmulas) para no perder fidelidad: los renderers canvas
 * (f8/I8/Z8 de PIXEL, u4 de GLASSY, op de CNOISE) y los generadores de geometría y color
 * que usan los componentes SVG/CSS de la vista previa.
 * La segunda parte pinta en canvas lo que en la vista previa del original es CSS o SVG
 * (yl(), ju, ku, jp, Rp, Dp, .jg-cube-layer, .jg-arch-*), con los mismos gradientes y capas.
 */
import type { GradientState } from '../lib/types';
import { SKYLINES, SKYLINE_CITIES, type SkylineCityId } from '../lib/skylines';

/** j0: las siluetas de skylines-*.js. */
const j0: Record<string, any> = SKYLINES;

// =====================================================================================
// Código del original (transcrito)
// =====================================================================================

function Qe(e?: any) {
    const t = parseInt(e.slice(1), 16);
    return [t >> 16 & 255, t >> 8 & 255, t & 255];
}
function An(e?: any, t?: any, n?: any) {
    const o = (r?: any) => {
        const l = r / 255;
        return l <= .03928 ? l / 12.92 : Math.pow((l + .055) / 1.055, 2.4);
    };
    return .2126 * o(e) + .7152 * o(t) + .0722 * o(n);
}
function mt(e?: any) {
    const [t, n, o] = Qe(e);
    return An(t, n, o);
}
function Kt(e?: any) {
    const t = Qe(e).map((a?: any) => {
        const u = a / 255;
        return u <= .04045 ? u / 12.92 : Math.pow((u + .055) / 1.055, 2.4);
    });
    const [n, o, r] = t;
    const l = Math.cbrt(.4122214708 * n + .5363325363 * o + .0514459929 * r);
    const c = Math.cbrt(.2119034982 * n + .6806995451 * o + .1073969566 * r);
    const d = Math.cbrt(.0883024619 * n + .2817188376 * o + .6299787005 * r);
    return [.2104542553 * l + .793617785 * c - .0040720468 * d, 1.9779984951 * l - 2.428592205 * c + .4505937099 * d, .0259040371 * l + .7827717662 * c - .808675766 * d];
}
function n2(e?: any, t?: any, n?: any) {
    const o = Math.pow(e + .3963377774 * t + .2158037573 * n, 3);
    const r = Math.pow(e - .1055613458 * t - .0638541728 * n, 3);
    const l = Math.pow(e - .0894841775 * t - 1.291485548 * n, 3);
    return [4.0767416621 * o - 3.3077115913 * r + .2309699292 * l, -1.2684380046 * o + 2.6097574011 * r - .3413193965 * l, -.0041960863 * o - .7034186147 * r + 1.707614701 * l].map((d?: any) => {
        const a = d <= .0031308 ? d * 12.92 : 1.055 * Math.pow(Math.max(0, d), .4166666666666667) - .055;
        return Math.min(255, Math.max(0, Math.round(a * 255)));
    });
}
function Ir(e?: any, t?: any, n?: any) {
    const o = Kt(e);
    const r = Kt(t);
    return n2(o[0] + (r[0] - o[0]) * n, o[1] + (r[1] - o[1]) * n, o[2] + (r[2] - o[2]) * n);
}
function me(e?: any, t?: any, n?: any) {
    const [o, r, l] = Ir(e, t, n);
    return `#${(1 << 24 | o << 16 | r << 8 | l).toString(16).slice(1)}`;
}
function We(e?: any, t?: any) {
    const [n, o, r] = Qe(e);
    return `rgba(${n}, ${o}, ${r}, ${t})`;
}
function m1(e?: any, t?: any, n: any = 6, o: any = !1) {
    if (e.length < 2) {
        return e.map((l?: any, c?: any) => [l, t[c] ?? .5]);
    }
    const r: any[] = [];
    for (let l = 0; l < e.length - 1; l++) {
        r.push([e[l], t[l]]);
        for (let c = 1; c <= n; c++) {
            const d = c / (n + 1);
            const a = o ? d * d * (3 - 2 * d) : d;
            r.push([me(e[l], e[l + 1], a), t[l] + (t[l + 1] - t[l]) * d]);
        }
    }
    return r.push([e[e.length - 1], t[e.length - 1]]), r;
}
const ah = [{ id: "square", name: "Square" }, { id: "circle", name: "Circle" }, { id: "hex", name: "Hexagon" }, { id: "clover", name: "Clover" }, { id: "flower", name: "Flower" }, { id: "scallop", name: "Scallop" }, { id: "heart", name: "Heart" }, { id: "star", name: "Star" }, { id: "leaf", name: "Leaf" }, { id: "drop", name: "Drop" }];
function i1(e?: any) {
    return Array.from({ length: Math.max(0, e - 1) }, (_t?: any, n?: any) => (n + 1) / e);
}
function Es(e?: any, t?: any) {
    if (e <= 1) {
        return [50];
    }
    const o = [0, ...t && t.length === e - 1 ? t : i1(e), 1];
    return Array.from({ length: e }, (_r?: any, l?: any) => (o[l] + o[l + 1]) / 2 * 100);
}
function $e(e?: any, t?: any, n?: any) {
    const o = Es(e.length, t).map((r?: any) => r / 100);
    if (n <= o[0]) {
        return Qe(e[0]);
    }
    if (n >= o[o.length - 1]) {
        return Qe(e[e.length - 1]);
    }
    for (let r = 0; r < o.length - 1; r++) {
        if (n >= o[r] && n <= o[r + 1]) {
            const l = (n - o[r]) / Math.max(1e-6, o[r + 1] - o[r]);
            return Ir(e[r], e[r + 1], l);
        }
    }
    return Qe(e[e.length - 1]);
}
function Ct(e?: any, t?: any, n?: any) {
    const [o, r, l] = $e(e, t, n);
    return `#${(1 << 24 | (o | 0) << 16 | (r | 0) << 8 | (l | 0)).toString(16).slice(1)}`;
}
const o0 = [[16, 82], [78, 26], [88, 84], [24, 16], [50, 55], [62, 100]];
function R0(e?: any, t?: any) {
    return (t == null ? void 0 : t[e]) ?? o0[e % o0.length];
}
const wn = [[72, 58], [56, 72], [78, 62], [50, 44], [90, 76], [62, 50]];
const Dr = 22;
const Pr = 72;
const $s = { cx: .5, cy: .5, r: .62 };
const o8 = $s.r / .5;
function N0(e?: any) {
    const t = e[0];
    const n = e[e.length - 1];
    const o = Math.max(1e-6, n - t);
    return e.map((r?: any) => (r - t) / o * .88);
}
function a8(e?: any) {
    return e.reduce((t?: any, n?: any) => mt(n) > mt(t) ? n : t, e[0]);
}
function i8(e?: any, t?: any) {
    return me(e, "#F7F4EE", t);
}
function Tr(e?: any) {
    const t = a8(e);
    return mt(t) < .5 ? i8(t, .55) : t;
}
const Rh = 9;
const $0 = { steps: 0, dir: "in", fx: 50, fy: 50, soft: 50, w: 50, h: 50, zoom: 50, ox: 50, oy: 50 };
const l8 = 14;
function Bs(e?: any) {
    return { ...$0, ...e ?? {} };
}
function c8(e?: any, t?: any, n?: any) {
    const o = (n == null ? void 0 : n.dir) ?? "in";
    const r = mt(e[e.length - 1]) <= mt(e[0]);
    const l = o === "in" !== r;
    const c = l ? [...e].reverse() : e;
    const d = l && t && t.length === e.length - 1 ? t.map((a?: any) => 1 - a).reverse() : t;
    return { pal: c, pd: d };
}
function bo(e?: any, t?: any) {
    return c8(e, void 0, t).pal[0];
}
function Eo(e?: any) {
    return ((e == null ? void 0 : e.soft) ?? $0.soft) / 50;
}
function D3(e?: any) {
    return .55 + .9 * ((e ?? 50) / 100);
}
function P3(e?: any, t?: any) {
    const n = e.length - 1;
    const o = Math.min(n, Math.max(0, t * n));
    const r = Math.min(n - 1, Math.floor(o));
    return e[r] + (e[r + 1] - e[r]) * (o - r);
}
function O0(e?: any, t?: any, n?: any) {
    const o = Bs(n);
    const r = e.length;
    if (r < 2) {
        return [];
    }
    const l = !(o.steps >= 2);
    const c = l ? r - 1 : Math.max(2, Math.min(l8, Math.round(o.steps)));
    const { pal: d, pd: a } = c8(e, t, o);
    const u = D3(o.w);
    const h = D3(o.h);
    const p = Z1(r, a);
    const f = (y?: any) => {
        const j = Math.round(84 * (1 - P3(p, y / (c + 1))));
        return [Math.min(96, j * u), Math.min(96, j * h)];
    };
    const [m, C] = f(1);
    const b = Math.max(1, 100 / m, 100 / C);
    const x = Math.min(100, Math.max(0, o.zoom ?? 50));
    const F = x <= 50 ? .4 + .6 * (x / 50) : 1 + (b - 1) * ((x - 50) / 50);
    const S = (o.ox ?? 50) - 50;
    const $ = (o.oy ?? 50) - 50;
    const D = (y?: any) => Math.abs(y - 100) < .1 ? 100.1 : y;
    const P: any[] = [];
    for (let y = 1; y <= c; y++) {
        const [j, v] = f(y);
        const A = D(j * F);
        const I = D(v * F);
        const R = l ? d[y] : Ct(d, a, P3(p, (y + .5) / (c + 1)));
        const M = y / c;
        const w = (B?: any, L?: any) => L >= 100 ? B : Math.min(100 - L / 2, Math.max(L / 2, B));
        const E = w(50 + (o.fx - 50) * M, A) + S;
        const k = w(50 + (o.fy - 50) * M, I) + $;
        P.push({ szx: A, szy: I, cx: E, cy: k, color: R });
    }
    return P;
}
function In(e?: any, t?: any, n?: any) {
    const o = Z1(e, t);
    return (o[n + 1] - o[n]) * e;
}
function Gr(e?: any) {
    return Math.min(1.45, Math.max(.55, Math.sqrt(e)));
}
function Z1(e?: any, t?: any) {
    return [0, ...t && t.length === e - 1 ? t : i1(e), 1];
}
const $h = 13;
const Bt = 12;
const Oh = .82;
const Bh = .52;
const Dh = .86;
const Ph = .64;
const Th = .14;
const _3 = .22;
const Gt = 20;
const Gh = .09;
const Di = 30;
const _h = .5;
const Hh = .032;
const Uh = 2.4;
const Wh = .018;
const Wr = 1.1;
const cr = .12;
const Vh = .075;
const u8 = .014;
function Fn(e?: any, t?: any, n: any = $h) {
    const o = Math.min(e, t) / n;
    const r = Math.max(4, Math.round(e / o));
    const l = Math.max(4, Math.round(t / o));
    return { cols: r, rows: l, cw: e / r, ch: t / l };
}
function jt(e?: any, t?: any) {
    const n = Math.sin(e * 127.1 + t * 311.7) * 43758.5453;
    return n - Math.floor(n);
}
function Kh(e?: any, t?: any, n?: any, o?: any, r: any = Bt, l: any = Gt) {
    const c = Math.max(2, Math.round(r));
    const d = (n + .5) / e.cols;
    const a = (t + .5) / e.rows;
    const u = Oh + .014 * Math.sin(o * .72);
    const h = Bh + .01 * Math.cos(o * .58);
    const p = 1 + Hh * Math.sin(o * Uh);
    const f = d + (a - h) * Th + .028 * Math.sin(a * Math.PI * 1.15 + .35);
    const m = Math.abs(f - u) / (Dh * p);
    const C = Math.abs(a - h) / (Ph * p);
    const b = 1 - Ke(Math.max(m, C));
    const x = Ke(d * .86 + (1 - Math.abs(a - h) * 2) * .14);
    const F = Ke(b * (1 - _3) + x * _3);
    const S = jt(t, n);
    let $ = Math.round(F * c);
    const D = Math.max(0, l - Di) / (100 - Di) * _h;
    if (D > 0) {
        const j = jt(t * 3 + 17, n * 7 + 5);
        j < D && ($ += j < D / 2 ? -1 : 1);
    }
    const P = (S - .5) * Gh * (Math.min(l, Di) / 100);
    const y = Wh * Math.sin(o * Wr + S * Math.PI * 2);
    return Ke($ / c + P + y);
}
function p8(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = Bt, d: any = Gt) {
    return Ve($e(e, t, Kh(n, o, r, l, c, d)));
}
function f8(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = Pe, d: any = Bt, a: any = Gt) {
    const u = Fn(t, n, Qr(c));
    for (let p = 0; p < u.rows; p++) {
        for (let f = 0; f < u.cols; f++) {
            e.fillStyle = p8(o, r, u, p, f, l, d, a);
            e.fillRect(Math.floor(f * u.cw), Math.floor(p * u.ch), Math.ceil(u.cw) + 1, Math.ceil(u.ch) + 1);
        }
    }
    const h = Math.max(.65, Math.min(u.cw, u.ch) * u8);
    e.fillStyle = `rgba(255,255,255,${cr})`;
    for (let p = 1; p < u.cols; p++) {
        e.fillRect(Math.round(p * u.cw) - h, 0, h, n);
    }
    for (let p = 1; p < u.rows; p++) {
        e.fillRect(0, Math.round(p * u.ch) - h, t, h);
    }
    e.fillStyle = We(Ct(o, r, 0), Vh);
    for (let p = 1; p < u.cols; p++) {
        e.fillRect(Math.round(p * u.cw), 0, h, n);
    }
    for (let p = 1; p < u.rows; p++) {
        e.fillRect(0, Math.round(p * u.ch), t, h);
    }
}
const Vr = 4;
const Kr = 100;
const zr = 45;
const zh = .5;
const Yh = .5;
const Yr = .71;
const Zh = .57;
const Zr = .85;
const g8 = .63;
const m8 = .52;
const a0 = .14;
const C8 = .8;
const i0 = 18;
const So = 2.9;
const x8 = 6.5;
const F8 = .016;
const y8 = .026;
const b8 = .052;
const yn = .568;
const r0 = .658;
const l0 = .026;
const E8 = .26;
const S8 = .05;
const v8 = .62;
const A8 = .2;
const w8 = .03;
const Ks = .9;
const H3 = .21;
const Xh = .55;
const qh = .06;
const Jh = .41;
const Qh = .21;
const U3 = .35;
const eu = .75;
function Xr(e?: any) {
    return Ke((e - (ge - Ks)) / Ks);
}
function M8(e?: any, t?: any) {
    if (t >= 1) {
        return 1;
    }
    const n = Ke((t - (qh + e * Jh)) / Qh);
    if (n <= 0) {
        return 0;
    }
    if (n >= 1) {
        return 1;
    }
    const o = n - 1;
    return 1 + 2.2 * o * o * o + 1.2 * o * o;
}
function j8(e?: any) {
    if (e >= 1) {
        return 1;
    }
    const t = Ke((e - U3) / (eu - U3));
    return t * t * (3 - 2 * t);
}
function k8(e?: any) {
    if (e >= 1) {
        return 1;
    }
    const t = Ke((e - H3) / (Xh - H3));
    return t * t * (3 - 2 * t);
}
function qr(e: any = Pe) {
    const t = e < 0 ? 0 : e > 100 ? 100 : e;
    return Math.round(8 + .12 * t);
}
function Lo(e?: any) {
    return { x: zh + .016 * Math.sin(e * .62), y: Yh + .013 * Math.cos(e * .54) };
}
function L8(e?: any, t?: any, n?: any) {
    const o = Lo(n);
    const r = 1 + .018 * Math.sin(n * .86);
    const l = (e - o.x) / (Yr * r);
    const c = (t - o.y) / (Zh * r);
    return Math.pow(Ke(Math.sqrt(l * l + c * c)), Zr);
}
function su(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = 1) {
    const d = Lo(l);
    if (e.fillStyle = Ve($e(o, r, 1)), e.fillRect(0, 0, t, n), c <= 0) {
        return;
    }
    const a = t * g8;
    const u = n * m8;
    const h = Math.max(.08, u / Math.max(1, a));
    e.save();
    e.globalAlpha = c;
    e.translate(t * d.x, n * d.y);
    e.scale(1, h);
    const p = e.createRadialGradient(0, 0, 0, 0, 0, a);
    for (let f = 0; f < i0; f++) {
        const m = f / (i0 - 1);
        p.addColorStop(m, Ve($e(o, r, a0 + (1 - a0) * Math.pow(m, C8))));
    }
    e.fillStyle = p;
    e.fillRect(-t * 2, -n * 2 / h, t * 4, n * 4 / h);
    e.restore();
}
let ma: any = null;
function nu(e?: any, t?: any, n?: any, o?: any) {
    const r = `${e.toFixed(2)}|${t.toFixed(2)}|${n}|${o.toFixed(3)}`;
    if (ma && ma.key === r) {
        return ma.sprite;
    }
    const l = Math.ceil(e * .2);
    const c = (S?: any) => {
        const $ = document.createElement("canvas");
        return $.width = $.height = Math.max(1, Math.ceil(S)), $;
    };
    const d = c(e + l * 2);
    const a = d.getContext("2d")!;
    a.translate(l, l);
    a.shadowColor = We(n, .1);
    a.shadowBlur = e * .09;
    a.shadowOffsetY = e * .05;
    V1(a, e, e, t);
    a.fillStyle = "#000";
    a.fill();
    a.shadowColor = "rgba(0,0,0,0)";
    a.globalCompositeOperation = "destination-out";
    V1(a, e, e, t);
    a.fill();
    const u = c(e);
    const h = u.getContext("2d")!;
    V1(h, e, e, t);
    h.clip();
    const p = .07 + o * .26;
    const f = h.createRadialGradient(e * .3, e * .243, 0, e * .3, e * .243, e * .78);
    for (let S = 0; S <= 4; S++) {
        const $ = S / 4;
        f.addColorStop($, `rgba(255,255,255,${(p * Math.pow(1 - $, 1.8)).toFixed(3)})`);
    }
    h.fillStyle = f;
    h.fillRect(0, 0, e, e);
    const m = .04 + o * .12;
    const C = h.createRadialGradient(e * .76, e * .81, 0, e * .76, e * .81, e * .82);
    for (let S = 0; S <= 4; S++) {
        const $ = S / 4;
        C.addColorStop($, We(n, m * Math.pow(1 - $, 1.8)));
    }
    h.fillStyle = C;
    h.fillRect(0, 0, e, e);
    const b = h.createRadialGradient(e * .47, e * .46, 0, e * .47, e * .46, e * .56);
    b.addColorStop(.9, We(n, 0));
    b.addColorStop(1, We(n, .08));
    h.fillStyle = b;
    h.fillRect(0, 0, e, e);
    const x = h.createRadialGradient(e * .53, e * .54, 0, e * .53, e * .54, e * .56);
    x.addColorStop(.93, "rgba(255,255,255,0)");
    x.addColorStop(1, "rgba(255,255,255,0.16)");
    h.fillStyle = x;
    h.fillRect(0, 0, e, e);
    const F = { shadow: d, overlay: u, pad: l };
    return ma = { key: r, sprite: F }, F;
}
function ou(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = 1) {
    if (c <= 0) {
        return;
    }
    const d = Lo(l);
    const a = Math.sin(l * So);
    const u = 1.0175 + .0175 * a;
    const h = Ct(o, r, v8);
    const p = me(h, "#FFFFFF", .38);
    const f = t * yn * u;
    const m = n * r0 * u;
    const C = Math.max(.08, m / Math.max(1, f));
    e.save();
    e.globalCompositeOperation = "screen";
    e.globalAlpha = (E8 + S8 * a) * c;
    e.translate(t * d.x, n * (d.y + l0));
    e.scale(1, C);
    const b = e.createRadialGradient(0, 0, 0, 0, 0, f);
    b.addColorStop(0, We(h, .75));
    b.addColorStop(.42, We(p, .28));
    b.addColorStop(1, We(p, 0));
    e.fillStyle = b;
    e.fillRect(-t * 2, -n * 2 / C, t * 4, n * 4 / C);
    e.restore();
}
function au(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = 1) {
    if (c <= 0) {
        return;
    }
    const d = Lo(l);
    const a = Math.sin(l * So);
    const u = 1.0175 + .0175 * a;
    const h = t * yn * u;
    const p = n * r0 * u;
    const f = Math.max(.08, p / Math.max(1, h));
    const m = (b?: any) => Ct(o, r, Math.pow(Ke(b * (yn / Yr)), Zr));
    e.save();
    e.globalAlpha = (A8 + w8 * a) * c;
    e.translate(t * d.x, n * (d.y + l0));
    e.scale(1, f);
    const C = e.createRadialGradient(0, 0, 0, 0, 0, h);
    C.addColorStop(0, We(m(.1), 0));
    C.addColorStop(.28, We(m(.28), .4));
    C.addColorStop(.5, We(m(.5), 1));
    C.addColorStop(.72, We(m(.72), .35));
    C.addColorStop(.95, We(m(.95), 0));
    e.fillStyle = C;
    e.fillRect(-t * 2, -n * 2 / f, t * 4, n * 4 / f);
    e.restore();
}
function I8(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = Pe, d: any = Vr, a: any = Kr, u: any = zr) {
    const h = Xr(l);
    const p = k8(h);
    const f = j8(h);
    su(e, t, n, o, r, l, p);
    ou(e, t, n, o, r, l, f);
    const m = Fn(t, n, qr(c));
    const C = Math.min(m.cw, m.ch);
    const b = Ke(d / 100);
    const x = Ke(a / 100);
    const F = Ke(u / 100);
    const S = Math.max(2, C * (1 - b));
    const $ = S / 2 * x;
    const D = o[0];
    const P = nu(S, $, D, F);
    for (let y = 0; y < m.rows; y++) {
        for (let j = 0; j < m.cols; j++) {
            const v = (j + .5) / m.cols;
            const A = (y + .5) / m.rows;
            const I = (v - .5) / .5;
            const R = (A - .52) / .52;
            const M = Math.min(1, Math.sqrt(I * I + R * R) / Math.SQRT2);
            const w = M8(M, h);
            if (w < .02) {
                continue;
            }
            const E = l * So - M * x8;
            const B = C * (y8 + b8 * (1 - M)) * Math.sin(E);
            const L = 1 + F8 * Math.sin(E - .7);
            const T = w < 1 ? w : L;
            const G = j * m.cw + (m.cw - S) / 2;
            const H = y * m.ch + (m.ch - S) / 2 + B;
            const W = G + S / 2;
            const U = H + S / 2;
            const V = S * T;
            const K = (S + P.pad * 2) * T;
            const Y = Ct(o, r, L8(v, A, l));
            w < 1 && (e.globalAlpha = Math.min(1, w * 1.4));
            e.drawImage(P.shadow, W - K / 2, U - K / 2, K, K);
            e.save();
            e.translate(W - V / 2, U - V / 2);
            V1(e, V, V, $ * T);
            e.fillStyle = Y;
            e.fill();
            e.restore();
            e.drawImage(P.overlay, W - V / 2, U - V / 2, V, V);
            w < 1 && (e.globalAlpha = 1);
        }
    }
    au(e, t, n, o, r, l, f);
}
const _t = 50;
function Jr(e: any = Pe) {
    const t = e < 0 ? 0 : e > 100 ? 100 : e;
    return Math.round(6 + .08 * t);
}
function Qr(e: any = Pe) {
    const t = e < 0 ? 0 : e > 100 ? 100 : e;
    return Math.round(8 + .1 * t);
}
const iu = .4;
const ru = .78;
const d0 = .72;
const h0 = .62;
const u0 = 14;
const lu = .024;
const cu = .045;
const p0 = .016;
const R8 = .19;
const N8 = .28;
const $8 = .09;
const O8 = .075;
const B8 = .045;
const du = .28;
const hu = 3.5;
const uu = .5;
const pu = 2.6;
const D8 = .32;
const P8 = .011;
const T8 = 1.35;
const G8 = .34;
const _8 = 128.1;
const H8 = .68;
const U8 = .36;
const W8 = .17;
const k2 = 1.15;
const W3 = .05;
function el(e?: any) {
    return { x: iu + .024 * Math.sin(e * .62), y: ru + lu * Math.cos(e * .54) };
}
function f0(e?: any, t?: any, n?: any) {
    const o = el(n);
    const r = (e - o.x) / d0;
    const l = (t - o.y) / h0;
    return Ke(Math.sqrt(r * r + l * l));
}
function fu(e?: any, t?: any, n: any = _t) {
    const o = (t + .5) / e.cols;
    const r = n < 0 ? 0 : n > 100 ? 100 : n;
    const l = Math.floor(e.rows * .78 * (1 - r / 100));
    const c = o < .4 ? 0 : o < .5 ? 1 : o < .7 ? 2 : 1;
    return Math.min(e.rows - 1, l + c);
}
function V8(e?: any, t?: any, n: any = _t) {
    const o = Ke((t - (ge - k2)) / k2);
    const r: any[] = [];
    for (let d = 0; d < e.rows; d++) {
        for (let a = 0; a < e.cols; a++) {
            const u = fu(e, a, n);
            if (d < u) {
                continue;
            }
            const h = (d - u) / Math.max(1, e.rows - u - 1);
            jt(d * 5 + 11, a * 13 + 7) < du * Math.pow(1 - h, hu) || r.push({ r: d, c: a, start: u, h: jt(d, a) });
        }
    }
    let l: any = null;
    if (o < 1) {
        const d = [...r].sort((a?: any, u?: any) => a.h - u.h || a.r - u.r || a.c - u.c);
        l = new Map(d.map((a?: any, u?: any) => [a.r * 4096 + a.c, d.length > 1 ? u / (d.length - 1) : 0]));
    }
    const c: any[] = [];
    for (const { r: d, c: a, start: u, h } of r) {
        let p = 1;
        if (l) {
            const x = l.get(d * 4096 + a);
            if (p = Xe((o - x * (1 - W3)) / W3), p <= .01) {
                continue;
            }
        }
        const f = cu * Math.sin(t * Wr + h * Math.PI * 2);
        const m = (d - u) / Math.max(1, e.rows - u - 1);
        const C = uu * Xe(1 - (d - u) / pu);
        const b = Ke(.88 + m * .06 + (h - .5) * .04 + f) * p;
        c.push({ x: a * e.cw, y: d * e.ch, r: d, c: a, alpha: b, pop: p, veil: C });
    }
    return c;
}
function V1(e?: any, t?: any, n?: any, o?: any) {
    const r = Math.min(o, t / 2, n / 2);
    e.beginPath();
    e.moveTo(r, 0);
    e.arcTo(t, 0, t, n, r);
    e.arcTo(t, n, 0, n, r);
    e.arcTo(0, n, 0, 0, r);
    e.arcTo(0, 0, t, 0, r);
    e.closePath();
}
let V3: any = null;
let K3: any = null;
const K8 = .14;
const z8 = .09;
const Y8 = .03;
const z3 = .16;
function Y3(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any) {
    const c = el(l);
    e.fillStyle = Ve($e(o, r, 1));
    e.fillRect(0, 0, t, n);
    const d = t * d0;
    const a = n * h0;
    const u = Math.max(.08, a / Math.max(1, d));
    e.save();
    e.translate(t * c.x, n * c.y);
    e.scale(1, u);
    const h = e.createRadialGradient(0, 0, 0, 0, 0, d);
    for (let p = 0; p < u0; p++) {
        const f = p / (u0 - 1);
        h.addColorStop(f, Ve($e(o, r, f)));
    }
    e.fillStyle = h;
    e.fillRect(-t * 2, -n * 2 / u, t * 4, n * 4 / u);
    e.restore();
}
function Z8(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = Pe, d: any = _t) {
    const a = Fn(t, n, Jr(c));
    const u = Math.min(a.cw, a.ch);
    const h = a.cw * (1 - p0);
    const p = a.ch * (1 - p0);
    const f = (a.cw - h) / 2;
    const m = (a.ch - p) / 2;
    const C = Math.min(h, p) * R8;
    const b = V8(a, l, d);
    e.fillStyle = Ve($e(o, r, 1));
    e.fillRect(0, 0, t, n);
    e.globalAlpha = H8;
    Y3(e, t, n, o, r, l);
    e.globalAlpha = 1;
    const x = V3 ?? (V3 = document.createElement("canvas"));
    x.width !== t && (x.width = t);
    x.height !== n && (x.height = n);
    const F = x.getContext("2d")!;
    F.setTransform(1, 0, 0, 1, 0, 0);
    F.globalAlpha = 1;
    F.filter = "none";
    F.clearRect(0, 0, t, n);
    const S = Ct(o, r, 0);
    for (const V of b) {
        const K = .82 + .18 * V.pop;
        F.save();
        F.translate(V.x + f + h / 2, V.y + m + p / 2 + u * B8);
        F.scale(K, K);
        F.translate(-h / 2, -p / 2);
        V1(F, h, p, C);
        F.globalAlpha = V.alpha * .14;
        F.fillStyle = S;
        F.fill();
        F.restore();
    }
    F.globalAlpha = 1;
    e.filter = `blur(${(2 * u * O8).toFixed(1)}px)`;
    e.drawImage(x, 0, 0);
    e.filter = "none";
    const $ = K3 ?? (K3 = document.createElement("canvas"));
    $.width !== t && ($.width = t);
    $.height !== n && ($.height = n);
    const D = $.getContext("2d")!;
    D.setTransform(1, 0, 0, 1, 0, 0);
    D.globalAlpha = 1;
    D.filter = "none";
    D.clearRect(0, 0, t, n);
    Y3(D, t, n, o, r, l);
    D.fillStyle = `rgba(255,255,255,${Y8})`;
    D.fillRect(0, 0, t, n);
    const [P, y, j] = $e(o, r, 0);
    const v = [P, y, j];
    const A = [255, 255, 255];
    const I = (V?: any, K?: any, Y?: any) => [V[0] + (K[0] - V[0]) * Y, V[1] + (K[1] - V[1]) * Y, V[2] + (K[2] - V[2]) * Y];
    const R = _8 * Math.PI / 180;
    const M = Math.sin(R);
    const w = -Math.cos(R);
    const E = (Math.abs(M) * h + Math.abs(w) * p) / 2;
    const k = e.createRadialGradient(h * .3, p * .24, 0, h * .3, p * .24, u * .85);
    k.addColorStop(0, `rgba(255,255,255,${N8})`);
    k.addColorStop(.55, "rgba(255,255,255,0.05)");
    k.addColorStop(1, "rgba(255,255,255,0)");
    const B = e.createRadialGradient(h * .72, p * .86, 0, h * .72, p * .86, u * .9);
    B.addColorStop(0, `rgba(${P | 0},${y | 0},${j | 0},${$8})`);
    B.addColorStop(.6, `rgba(${P | 0},${y | 0},${j | 0},0.03)`);
    B.addColorStop(1, `rgba(${P | 0},${y | 0},${j | 0},0)`);
    const L = e.createLinearGradient(0, 0, 0, p);
    L.addColorStop(0, "rgba(255,255,255,0.22)");
    L.addColorStop(.16, "rgba(255,255,255,0.1)");
    L.addColorStop(.48, "rgba(255,255,255,0)");
    const T = e.createRadialGradient(h * .21, p * .15, 0, h * .21, p * .15, u * .1);
    T.addColorStop(0, `rgba(255,255,255,${G8})`);
    T.addColorStop(.7, "rgba(255,255,255,0.1)");
    T.addColorStop(1, "rgba(255,255,255,0)");
    for (const V of b) {
        const K = .82 + .18 * V.pop;
        const Y = P8 * Math.sin(l * T8 + jt(V.c + 5, V.r + 43) * Math.PI * 2);
        const ie = K * (1 + Y);
        const te = K * (1 - Y);
        const re = V.x + a.cw / 2;
        const z = V.y + a.ch / 2;
        const ne = (jt(V.c + 37, V.r + 11) - .5) * .03;
        const ae = Ke(f0((re - M * E) / t, (z - w * E) / n, l) + ne);
        const X = Ke(f0((re + M * E) / t, (z + w * E) / n, l) + ne);
        const Z = I($e(o, r, ae), A, V.veil);
        const ee = I($e(o, r, X), A, V.veil);
        const oe = I(Z, A, U8);
        const q = I(I(Z, ee, .5), A, .06);
        const le = I(ee, v, W8 * (1 - V.veil));
        const ue = e.createLinearGradient(h / 2 - M * E, p / 2 - w * E, h / 2 + M * E, p / 2 + w * E);
        ue.addColorStop(0, Ve(oe));
        ue.addColorStop(.5, Ve(q));
        ue.addColorStop(1, Ve(le));
        e.save();
        e.translate(V.x + f + h / 2, V.y + m + p / 2);
        e.scale(ie, te);
        e.translate(-h / 2, -p / 2);
        const se = u * z3 * (.7 + .6 * (jt(V.c + 91, V.r + 53) - .5));
        const he = u * z3 * (.55 + .6 * (jt(V.c + 17, V.r + 71) - .5));
        const Fe = .84;
        const ye = h * Fe;
        const Te = p * Fe;
        const Ae = Math.max(0, Math.min(t - ye, V.x + f + (h - ye) / 2 - se));
        const Be = Math.max(0, Math.min(n - Te, V.y + m + (p - Te) / 2 - he));
        e.globalAlpha = V.alpha * K8;
        V1(e, h, p, C);
        e.clip();
        e.drawImage($, Ae, Be, ye, Te, 0, 0, h, p);
        e.globalAlpha = V.alpha * z8;
        e.fillStyle = ue;
        V1(e, h, p, C);
        e.fill();
        e.globalAlpha = V.alpha;
        V1(e, h, p, C);
        e.fillStyle = k;
        e.fill();
        e.fillStyle = B;
        e.fill();
        V1(e, h, p, C);
        e.fillStyle = L;
        e.fill();
        V1(e, h, p, C);
        e.fillStyle = T;
        e.fill();
        const Se = e.createLinearGradient(0, 0, h, p);
        Se.addColorStop(0, "rgba(255,255,255,0.55)");
        Se.addColorStop(.42, "rgba(255,255,255,0.2)");
        Se.addColorStop(.72, We(S, .1));
        Se.addColorStop(1, We(S, .26));
        V1(e, h, p, C);
        e.strokeStyle = Se;
        e.lineWidth = Math.max(1.2, u * .022);
        e.stroke();
        e.restore();
    }
    const G = Math.floor(a.rows * .78 * (1 - Ke(d / 100)));
    const H = (G - 1.6) * a.ch;
    const W = (G + 1.2) * a.ch;
    const U = e.createLinearGradient(0, H, 0, W);
    U.addColorStop(0, "rgba(255,255,255,0)");
    U.addColorStop(.45, `rgba(255,255,255,${D8})`);
    U.addColorStop(.7, "rgba(255,255,255,0.1)");
    U.addColorStop(1, "rgba(255,255,255,0)");
    e.fillStyle = U;
    e.fillRect(0, Math.max(0, H), t, W - Math.max(0, H));
}
const ys = 100;
const Fs = 50;
const Zs = 50;
const qt = 50;
const L2 = .9;
const Z3 = .24;
function X8(e?: any) {
    const t = e < 0 ? 0 : e > 100 ? 100 : e;
    return Math.max(.15, 1 - .0088 * t);
}
const g0 = .08;
const gu = .06;
const mu = .12;
const Cu = .05;
const xu = .24;
const Fu = .14;
const yu = .02;
const q8 = .22;
const J8 = .16;
const Q8 = .06;
const e4 = .06;
const t4 = .42;
const s4 = .48;
const n4 = .4;
const o4 = .17;
const a4 = .085;
const i4 = .05;
const r4 = .006;
function l4(e: any = Pe) {
    return 4 + .09 * (e < 0 ? 0 : e > 100 ? 100 : e);
}
function X3(e?: any) {
    return .6 + .008 * (e < 0 ? 0 : e > 100 ? 100 : e);
}
function c4(e?: any) {
    return .115 - .09 * Ke(e / 100);
}
function d4(e?: any) {
    return .22 - .1 * Ke(e / 100);
}
function q3(e?: any, t?: any) {
    const n = e.length;
    let o = "";
    for (let r = 0; r < n; r++) {
        const l = e[r];
        const c = e[(r + n - 1) % n];
        const d = e[(r + 1) % n];
        const a = l[0] - c[0];
        const u = l[1] - c[1];
        const h = d[0] - l[0];
        const p = d[1] - l[1];
        const f = Math.hypot(a, u) || 1;
        const m = Math.hypot(h, p) || 1;
        const C = Math.min(t, f / 2) / f;
        const b = Math.min(t, m / 2) / m;
        const x = l[0] - a * C;
        const F = l[1] - u * C;
        const S = l[0] + h * b;
        const $ = l[1] + p * b;
        o += `${r === 0 ? "M" : "L"}${x.toFixed(2)} ${F.toFixed(2)}Q${l[0].toFixed(2)} ${l[1].toFixed(2)} ${S.toFixed(2)} ${$.toFixed(2)}`;
    }
    return o + "Z";
}
function tl(e?: any, t?: any, n?: any, o?: any) {
    const r = Math.min(t, n);
    if (e === "circle") {
        const d = (t / 2).toFixed(2);
        const a = (n / 2).toFixed(2);
        return `M${(t / 2).toFixed(2)} 0A${d} ${a} 0 1 1 ${(t / 2).toFixed(2)} ${n.toFixed(2)}A${d} ${a} 0 1 1 ${(t / 2).toFixed(2)} 0Z`;
    }
    if (e === "hex") {
        return q3([[t * .5, 0], [t, n * .25], [t, n * .75], [t * .5, n], [0, n * .75], [0, n * .25]], r * .12);
    }
    if (e === "heart") {
        return `M${(t * .5).toFixed(2)} ${(n * .9).toFixed(2)}C${(t * .13).toFixed(2)} ${(n * .66).toFixed(2)} ${(t * .02).toFixed(2)} ${(n * .42).toFixed(2)} ${(t * .08).toFixed(2)} ${(n * .26).toFixed(2)}C${(t * .13).toFixed(2)} ${(n * .12).toFixed(2)} ${(t * .27).toFixed(2)} ${(n * .05).toFixed(2)} ${(t * .38).toFixed(2)} ${(n * .09).toFixed(2)}C${(t * .44).toFixed(2)} ${(n * .11).toFixed(2)} ${(t * .48).toFixed(2)} ${(n * .15).toFixed(2)} ${(t * .5).toFixed(2)} ${(n * .2).toFixed(2)}C${(t * .52).toFixed(2)} ${(n * .15).toFixed(2)} ${(t * .56).toFixed(2)} ${(n * .11).toFixed(2)} ${(t * .62).toFixed(2)} ${(n * .09).toFixed(2)}C${(t * .73).toFixed(2)} ${(n * .05).toFixed(2)} ${(t * .87).toFixed(2)} ${(n * .12).toFixed(2)} ${(t * .92).toFixed(2)} ${(n * .26).toFixed(2)}C${(t * .98).toFixed(2)} ${(n * .42).toFixed(2)} ${(t * .87).toFixed(2)} ${(n * .66).toFixed(2)} ${(t * .5).toFixed(2)} ${(n * .9).toFixed(2)}Z`;
    }
    if (e === "star") {
        const d: any[] = [];
        for (let a = 0; a < 10; a++) {
            const u = -Math.PI / 2 + a * Math.PI / 5;
            const h = a % 2 === 0 ? 1 : .5;
            d.push([t / 2 + Math.cos(u) * (t / 2) * h, n / 2 + Math.sin(u) * (n / 2) * h]);
        }
        return q3(d, r * .06);
    }
    if (e === "clover") {
        const d = (t * .28).toFixed(2);
        const a = (t * .72).toFixed(2);
        const u = (n * .28).toFixed(2);
        const h = (n * .72).toFixed(2);
        const p = (t * .22).toFixed(2);
        const f = (n * .22).toFixed(2);
        return `M${d} ${u}A${p} ${f} 0 1 1 ${a} ${u}A${p} ${f} 0 1 1 ${a} ${h}A${p} ${f} 0 1 1 ${d} ${h}A${p} ${f} 0 1 1 ${d} ${u}Z`;
    }
    if (e === "flower" || e === "scallop") {
        const d = e === "flower" ? 6 : 12;
        const a = e === "flower" ? .32 : .42;
        const u = e === "flower" ? .19 : .13;
        const h = e === "flower" ? 1 : 0;
        const p = (u * t).toFixed(2);
        const f = (u * n).toFixed(2);
        let m = "";
        for (let C = 0; C <= d; C++) {
            const b = -Math.PI / 2 + C % d * Math.PI * 2 / d;
            const x = (t / 2 + Math.cos(b) * a * t).toFixed(2);
            const F = (n / 2 + Math.sin(b) * a * n).toFixed(2);
            m += C === 0 ? `M${x} ${F}` : `A${p} ${f} 0 ${h} 1 ${x} ${F}`;
        }
        return m + "Z";
    }
    if (e === "leaf") {
        const d = (t * .14).toFixed(2);
        const a = (n * .86).toFixed(2);
        const u = (t * .86).toFixed(2);
        const h = (n * .14).toFixed(2);
        const p = (t * .54).toFixed(2);
        const f = (n * .54).toFixed(2);
        return `M${d} ${a}A${p} ${f} 0 0 1 ${u} ${h}A${p} ${f} 0 0 1 ${d} ${a}Z`;
    }
    if (e === "drop") {
        return `M${(t * .5).toFixed(2)} ${(n * .05).toFixed(2)}C${(t * .63).toFixed(2)} ${(n * .24).toFixed(2)} ${(t * .87).toFixed(2)} ${(n * .4).toFixed(2)} ${(t * .87).toFixed(2)} ${(n * .61).toFixed(2)}A${(t * .37).toFixed(2)} ${(n * .34).toFixed(2)} 0 1 1 ${(t * .13).toFixed(2)} ${(n * .61).toFixed(2)}C${(t * .13).toFixed(2)} ${(n * .4).toFixed(2)} ${(t * .37).toFixed(2)} ${(n * .24).toFixed(2)} ${(t * .5).toFixed(2)} ${(n * .05).toFixed(2)}Z`;
    }
    const l = Math.min(o, t / 2, n / 2);
    const c = l.toFixed(2);
    return `M${l.toFixed(2)} 0H${(t - l).toFixed(2)}A${c} ${c} 0 0 1 ${t.toFixed(2)} ${l.toFixed(2)}V${(n - l).toFixed(2)}A${c} ${c} 0 0 1 ${(t - l).toFixed(2)} ${n.toFixed(2)}H${l.toFixed(2)}A${c} ${c} 0 0 1 0 ${(n - l).toFixed(2)}V${l.toFixed(2)}A${c} ${c} 0 0 1 ${l.toFixed(2)} 0Z`;
}
function sl(e?: any, t?: any, n: any = Pe, o: any = Fs, r: any = Zs, l: any = ys) {
    const c = Math.min(e, t) / l4(n);
    const d = c * X3(o);
    const a = c * X3(r);
    const u = .42 + .0068 * (l < 0 ? 0 : l > 100 ? 100 : l);
    const h = Math.max(3, Math.round(e * u / d));
    const p = Math.max(3, Math.round(t * u / a));
    return { cols: h, rows: p, tw: d, th: a, x0: (e - h * d) / 2, y0: (t - p * a) / 2 };
}
function dr(e?: any, t?: any, n?: any, o?: any, r?: any) {
    const l = Math.max(-100, Math.min(100, r));
    const c = l / 100 * (l >= 0 ? .6 : .45);
    if (Math.abs(c) < .001) {
        return { x: e, y: t, a: 1, b: 0, c: 0, d: 1 };
    }
    const d = n / 2;
    const a = o / 2;
    const u = Math.max(1, Math.hypot(d, a));
    const h = e - d;
    const p = t - a;
    const f = Math.hypot(h, p);
    const m = f / u * (f / u);
    const C = 1 + c * m;
    const b = Math.max(.3, Math.min(1.8, (1 + c) / C));
    const x = Math.max(.22, Math.min(1.8, (1 + c) * (1 - c * m) / (C * C)));
    const F = f > .001 ? h / f : 1;
    const S = f > .001 ? p / f : 0;
    const $ = (x - b) * F * S;
    return { x: d + h * b, y: a + p * b, a: x * F * F + b * S * S, b: $, c: $, d: x * S * S + b * F * F };
}
function nl(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = ys) {
    const d = t / 2;
    const a = n / 2;
    const u = e.cols * e.tw / 2;
    const h = e.rows * e.th / 2;
    const p = .95 + .3 * Ke(c / 100);
    return [{ x: d + u * p * (.4 + .03 * Math.sin(o * .42 + 2.1)), y: a - h * p * (.34 + .03 * Math.cos(o * .5 + .7)), rx: u * p * .56, ry: h * p * .6, c0: $e(r, l, .3), c1: $e(r, l, .55) }, { x: d - u * p * (.26 + .03 * Math.sin(o * .5)), y: a + h * p * (.1 + .03 * Math.cos(o * .44 + 1.3)), rx: u * p * .75, ry: h * p * .8, c0: $e(r, l, .1), c1: $e(r, l, .42) }, { x: d + u * p * (.06 + .03 * Math.cos(o * .38 + .4)), y: a + h * p * (.38 + .03 * Math.sin(o * .46 + 2.6)), rx: u * p * .52, ry: h * p * .46, c0: $e(r, l, 0), c1: $e(r, l, .18) }];
}
function bu(e?: any, t?: any, n?: any) {
    let o = 0;
    for (const r of e) {
        const l = Math.hypot((t - r.x) / r.rx, (n - r.y) / r.ry);
        o = Math.max(o, Ke((1 - l) / .5));
    }
    return 1 - o;
}
function h4(e?: any, t?: any, n?: any, o?: any, r?: any, l: any = 1) {
    const c = Ke((o - (ge - L2)) / L2);
    const d = Math.max(1, e.cols * e.tw / 2 * 1.2);
    const a = Math.max(1, e.rows * e.th / 2 * 1.2);
    const u: any[] = [];
    for (let h = 0; h < e.rows; h++) {
        for (let p = 0; p < e.cols; p++) {
            const f = e.x0 + (p + .5) * e.tw;
            const m = e.y0 + (h + .5) * e.th;
            const C = bu(r, f, m);
            const b = jt(h + 29, p + 61);
            const x = yu * Math.sin(o * Wr + b * Math.PI * 2);
            const F = Math.pow(l, 1.3);
            const S = jt(h * 3 + 7, p * 5 + 31);
            const $ = Xe((S - .62) / .38) * xu;
            const D = Xe((.38 - S) / .38) * Fu * (1 - C * .7);
            const P = Ke((gu + mu * Xe((C - .45) / .55) + (b - .5) * 2 * Cu + $) * F + x);
            let y = 1;
            if (c < 1) {
                const j = Ke(Math.hypot((f - t / 2) / d, (m - n / 2) / a) * .75 + jt(h + 3, p + 17) * .25);
                if (y = Xe((c - j * (1 - Z3)) / Z3), y <= .01) {
                    continue;
                }
            }
            u.push({ x: e.x0 + p * e.tw, y: e.y0 + h * e.th, r: h, c: p, paper: C, film: P, shade: D, alpha: y, pop: y });
        }
    }
    return u;
}
let J3: any = null;
let Q3: any = null;
function Eu(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any) {
    e.fillStyle = Ve($e(o, r, 1));
    e.fillRect(0, 0, t, n);
    for (const c of l) {
        const d = Math.max(.08, c.ry / Math.max(1, c.rx));
        e.save();
        e.translate(c.x, c.y);
        e.scale(1, d);
        const a = e.createRadialGradient(0, 0, 0, 0, 0, c.rx);
        a.addColorStop(0, `rgba(${c.c0[0] | 0},${c.c0[1] | 0},${c.c0[2] | 0},1)`);
        a.addColorStop(.5, `rgba(${c.c1[0] | 0},${c.c1[1] | 0},${c.c1[2] | 0},0.95)`);
        a.addColorStop(.8, `rgba(${c.c1[0] | 0},${c.c1[1] | 0},${c.c1[2] | 0},0.5)`);
        a.addColorStop(1, `rgba(${c.c1[0] | 0},${c.c1[1] | 0},${c.c1[2] | 0},0)`);
        e.fillStyle = a;
        e.fillRect(-c.rx, -c.rx, c.rx * 2, c.rx * 2);
        e.restore();
    }
}
function u4(e?: any, t?: any, n?: any, o?: any, r?: any, l?: any, c: any = Pe, d: any = ys, a: any = Fs, u: any = Zs, h: any = "square", p: any = 0, f: any = qt) {
    const m = Math.max(0, Math.min(100, u)) / 50;
    const C = sl(t, n, c, a, a, d);
    const b = Math.min(C.tw, C.th);
    const x = c4(d);
    const F = C.tw * (1 - x);
    const S = C.th * (1 - x);
    const $ = (C.tw - F) / 2;
    const D = (C.th - S) / 2;
    const P = Math.min(F, S) * d4(d);
    const y = new Path2D(tl(h, F, S, P));
    const j = nl(C, t, n, l, o, r, d);
    const v = h4(C, t, n, l, j, m);
    const A = Ct(o, r, 0);
    const I = Q3 ?? (Q3 = document.createElement("canvas"));
    I.width !== t && (I.width = t);
    I.height !== n && (I.height = n);
    const R = I.getContext("2d")!;
    R.setTransform(1, 0, 0, 1, 0, 0);
    R.globalAlpha = 1;
    R.filter = "none";
    Eu(R, t, n, o, r, j);
    e.fillStyle = Ve($e(o, r, 1));
    e.fillRect(0, 0, t, n);
    e.save();
    e.globalAlpha = s4;
    e.filter = `blur(${(2 * b * n4).toFixed(1)}px)`;
    e.drawImage(I, 0, 0);
    e.restore();
    const M = o4 * Xe((88 - d) / 34);
    if (M > .005) {
        const W = J3 ?? (J3 = document.createElement("canvas"));
        W.width !== t && (W.width = t);
        W.height !== n && (W.height = n);
        const U = W.getContext("2d")!;
        U.setTransform(1, 0, 0, 1, 0, 0);
        U.globalAlpha = 1;
        U.filter = "none";
        U.clearRect(0, 0, t, n);
        for (const V of v) {
            const K = .82 + .18 * V.pop;
            const Y = dr(V.x + $ + F / 2, V.y + D + S / 2, t, n, p);
            U.save();
            U.translate(Y.x, Y.y + b * i4);
            U.transform(Y.a, Y.b, Y.c, Y.d, 0, 0);
            U.scale(K, K);
            U.translate(-F / 2, -S / 2);
            U.globalAlpha = V.alpha * M * (1 - V.paper * .6);
            U.fillStyle = A;
            U.fill(y);
            U.restore();
        }
        e.filter = `blur(${(2 * b * a4).toFixed(1)}px)`;
        e.drawImage(W, 0, 0);
        e.filter = "none";
    }
    const w = Math.min(.42, q8 * (.55 + .45 * m));
    const E = e.createLinearGradient(0, 0, 0, S);
    E.addColorStop(0, `rgba(255,255,255,${w.toFixed(3)})`);
    E.addColorStop(.32, "rgba(255,255,255,0.03)");
    E.addColorStop(1, "rgba(255,255,255,0)");
    const k = e.createLinearGradient(0, 0, F, S);
    k.addColorStop(0, We(A, 0));
    k.addColorStop(.55, We(A, 0));
    k.addColorStop(1, We(A, Q8));
    const B = e.createLinearGradient(0, 0, F, S);
    B.addColorStop(0, `rgba(255,255,255,${t4})`);
    B.addColorStop(.45, "rgba(255,255,255,0.14)");
    B.addColorStop(1, We(A, .12));
    const L = e.createLinearGradient(0, S * .72, 0, S);
    L.addColorStop(0, We(A, 0));
    L.addColorStop(1, We(A, e4));
    const T = X8(f);
    const G = F * T;
    const H = S * T;
    for (const W of v) {
        const U = .82 + .18 * W.pop;
        const V = 1 + r4 * Math.sin(l * 1.1 + jt(W.c + 5, W.r + 43) * Math.PI * 2);
        const K = dr(W.x + $ + F / 2, W.y + D + S / 2, t, n, p);
        e.save();
        e.translate(K.x, K.y);
        e.transform(K.a, K.b, K.c, K.d, 0, 0);
        e.scale(U * V, U / V);
        e.translate(-F / 2, -S / 2);
        e.globalAlpha = W.alpha;
        e.clip(y);
        const Y = b * g0 * (jt(W.c + 91, W.r + 53) - .5) * 2;
        const ie = b * g0 * (jt(W.c + 17, W.r + 71) - .5) * 2;
        const te = Math.max(0, Math.min(t - G, W.x + $ + (F - G) / 2 - Y));
        const re = Math.max(0, Math.min(n - H, W.y + D + (S - H) / 2 - ie));
        e.drawImage(I, te, re, G, H, 0, 0, F, S);
        e.fillStyle = `rgba(255,255,255,${W.film.toFixed(3)})`;
        e.fillRect(0, 0, F, S);
        W.shade > .004 && (e.fillStyle = We(A, W.shade), e.fillRect(0, 0, F, S));
        e.fillStyle = E;
        e.fillRect(0, 0, F, S);
        e.fillStyle = k;
        e.fillRect(0, 0, F, S);
        e.fillStyle = L;
        e.fillRect(0, 0, F, S);
        e.strokeStyle = `rgba(255,255,255,${Math.min(.6, J8 * m * (.18 + .82 * W.paper)).toFixed(3)})`;
        e.lineWidth = b * .11;
        e.stroke(y);
        e.strokeStyle = B;
        e.lineWidth = Math.max(1, b * .016);
        e.stroke(y);
        e.restore();
    }
    e.globalAlpha = 1;
}
const ms = .86;
const Pe = 50;
const I2 = 6;
const uo = 40;
function vo(e: any = Pe) {
    const t = e < 0 ? 0 : e > 100 ? 100 : e;
    const n = Math.round(I2 + (uo - I2) / 100 * t);
    const o = 100 / n;
    return { cols: n, step: o, r: o * .47, vsp: o * .866 };
}
function ol(e: any = Pe) {
    const n = 4 + .06 * (e < 0 ? 0 : e > 100 ? 100 : e);
    return { s: n, w: Math.sqrt(3) * n, vsp: 1.5 * n };
}
function Ke(e?: any) {
    return e < 0 ? 0 : e > 1 ? 1 : e;
}
function Ve([e, t, n]: any) {
    return `rgb(${e | 0},${t | 0},${n | 0})`;
}
const wu = 5;
function al(e?: any, t?: any, n?: any) {
    const o: any[] = [];
    const r = Math.ceil(100 / n.vsp) + 2;
    const l = Math.ceil(100 / n.w) + 2;
    const c = (d?: any) => d < 0 ? 0 : d > 255 ? 255 : d;
    for (let d = -1; d <= r; d++) {
        for (let a = -1; a <= l; a++) {
            const u = a * n.w + (d & 1 ? n.w / 2 : 0);
            const h = d * n.vsp;
            const p = $e(e, t, Ke((u / 100 + h / 100) / 2));
            const f = Math.round((N2(a, d, 11) - .5) * 2 * wu);
            o.push({ cx: u, cy: h, rgb: [c(p[0] + f), c(p[1] + f), c(p[2] + f)], col: a, row: d });
        }
    }
    return o;
}
const Mu = 14;
const Mn = .11;
const il = [[0, 0, 0, 1], [0, 0, 1, .3], [1, 0, 0, .9]];
const rl = (e?: any, t?: any) => Math.min(2, Math.floor(N2(e, t, 3) * 3));
function ll(e: any = Pe) {
    const n = 4 + .06 * (e < 0 ? 0 : e > 100 ? 100 : e);
    return { s: n, w: 1.5 * n, vsp: Math.sqrt(3) * n };
}
function cl(e?: any, t?: any, n?: any) {
    const o: any[] = [];
    const r = Math.ceil(100 / n.w) + 2;
    const l = Math.ceil(100 / n.vsp) + 2;
    const c = (d?: any) => d < 0 ? 0 : d > 255 ? 255 : d;
    for (let d = -1; d <= r; d++) {
        for (let a = -1; a <= l; a++) {
            const u = d * n.w;
            const h = a * n.vsp + (d & 1 ? n.vsp / 2 : 0);
            const p = $e(e, t, Ke((u / 100 + h / 100) / 2));
            const f = Math.round((N2(d, a, 7) - .5) * 2 * Mu);
            o.push({ cx: u, cy: h, rgb: [c(p[0] + f), c(p[1] + f), c(p[2] + f)], col: d, row: a });
        }
    }
    return o;
}
function dl(e?: any) {
    const t: any[] = [];
    const n = Math.ceil(100 / e.vsp) + 1;
    for (let o = -1; o <= n; o++) {
        for (let r = -1; r <= e.cols; r++) {
            t.push({ cx: r * e.step + (o & 1 ? e.step / 2 : 0) + e.step / 2, cy: o * e.vsp + e.vsp / 2 });
        }
    }
    return t;
}
function N2(e?: any, t?: any, n?: any) {
    const o = Math.sin(e * 127.1 + t * 311.7 + n * 74.7) * 43758.5453;
    return o - Math.floor(o);
}
const ge = 20.75;
const Xe = (e?: any) => {
    const t = Math.min(1, Math.max(0, e));
    return t * t * (3 - 2 * t);
};
const z1 = { angle: 32, stretch: 62, spread: 55 };
const uc = [[-.1, .16, .45, .105, .65, 2, 0, 7], [-.2, -.3, .5, .105, .9, 0, 0, 6], [.35, -.32, .35, .08, .6, 0, .4, -8], [-.35, .28, .4, .095, .8, 0, 0, -6], [.3, .34, .3, .08, .5, 1, 0, 10], [.15, .04, .55, .1, .95, 2, 0, -3], [-.05, -.12, .55, .105, .95, 1, .1, 5], [.25, -.09, .5, .12, 1, 3, .9, -4]];
const np = .0416;
let pc: any = null;
function op(e?: any, t?: any, n?: any, o?: any, r: any = z1) {
    if (!o.length) {
        return;
    }
    const l = Number(r.angle) || 0;
    const c = l / 180 * Math.PI;
    const d = Math.cos(c);
    const a = Math.sin(c);
    const u = .55 + (Number(r.stretch) || 0) / 100 * 1.1;
    const h = .5 + (Number(r.spread) || 0) / 100 * 1.2;
    const p = o.length > 1 ? o.slice(1) : o;
    const f = Math.hypot(t, n);
    const m = np * f;
    const C = Math.ceil(m * 3.2);
    const b = pc ?? (pc = document.createElement("canvas"));
    b.width = t + 2 * C;
    b.height = n + 2 * C;
    const x = b.getContext("2d")!;
    x.clearRect(0, 0, b.width, b.height);
    x.fillStyle = o[0];
    x.fillRect(0, 0, b.width, b.height);
    for (let F = 0; F < uc.length; F++) {
        const S = uc[F];
        let $ = p[S[5] % p.length];
        S[6] && ($ = me($, "#FFFFFF", S[6]));
        const D = S[2] * u * .832 * f;
        const P = S[3] * h * .555 * f;
        const y = S[1] * h;
        const j = C + (.5 + S[0] * d - y * a) * t;
        const v = C + (.5 + S[0] * a + y * d) * n;
        x.save();
        x.translate(j, v);
        x.rotate((l + (S[7] || 0)) / 180 * Math.PI);
        x.scale(D, P);
        const A = x.createRadialGradient(0, 0, 0, 0, 0, 1);
        const I = Qe($);
        A.addColorStop(0, `rgba(${I[0]},${I[1]},${I[2]},${S[4]})`);
        A.addColorStop(.55, `rgba(${I[0]},${I[1]},${I[2]},${(S[4] * .85).toFixed(3)})`);
        A.addColorStop(1, `rgba(${I[0]},${I[1]},${I[2]},0)`);
        x.fillStyle = A;
        x.beginPath();
        x.arc(0, 0, 1, 0, Math.PI * 2);
        x.fill();
        x.restore();
    }
    e.save();
    e.filter = `blur(${m.toFixed(1)}px)`;
    e.drawImage(b, -C, -C);
    e.restore();
    e.filter = "none";
}
const kn = "#F7F4EC";
const x0 = .46;
const bl = .7;
const F0 = .58;
const El = 1.05;
const D4 = .04;
const P4 = .58;
const y0 = .025;
function yp(e?: any, t?: any) {
    const n = Es(e, t).map((o?: any) => o / 100);
    return Array.from({ length: e }, (_o?: any, r?: any) => (1 - n[e - 1 - r]) * .92);
}
function Sl(e?: any, t?: any) {
    const n = [...e].reverse();
    const o = yp(e.length, t);
    return [[me(n[0], "#FFFFFF", .16), 0], ...n.map((c?: any, d?: any) => [c, Math.min(.995, .1 + o[d] * .9)])].sort((c?: any, d?: any) => c[1] - d[1]);
}
const Ea = 4200;
const eo = [3, 7, 17, 30, 39, 4];
const yc = [[.95, 1], [.9, 1], [.82, .96], [.7, .9], [.55, .78], [.4, .62]];
const wl = [.55, .68, .8, .9];
const wp = 3;
function b0(e?: any) {
    const t = e.length;
    const n = e[0];
    const o = e[Math.min(t - 1, Math.round((t - 1) * .6))];
    const r = e[t - 1];
    return [me("#FFFFFF", n, .12), me("#FFFFFF", n, .42), me(n, o, .25), me(n, o, .5), me(n, o, .72), me(o, r, .4)];
}
function G4(e?: any) {
    let t = e | 0;
    return () => {
        t = t + 1831565813 | 0;
        let n = Math.imul(t ^ t >>> 15, 1 | t);
        return n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n, ((n ^ n >>> 14) >>> 0) / 4294967296;
    };
}
function Mp(e?: any, t?: any) {
    const n = eo.reduce((r?: any, l?: any) => r + l, 0);
    let o = e() * n * (1 - .5 * t);
    for (let r = 0; r < eo.length; r++) {
        if (o < eo[r]) {
            return r;
        }
        o -= eo[r];
    }
    return eo.length - 1;
}
function Ml(e?: any, t?: any, n?: any, o?: any) {
    const r = o == null || Number.isNaN(o) ? .44 : o;
    const l = _4(n);
    const c: any[] = [];
    const d = 64;
    for (let a = 0; a < l; a++) {
        const u = kl(a, l);
        if (u < .1) {
            continue;
        }
        const h = Ll(a);
        const p = Math.min(1, Math.max(0, (u - .1) / .25));
        const f = t * (.012 + .022 * h.t0) * (.2 + .9 * u);
        const m: any[] = [];
        const C: any[] = [];
        for (let b = 0; b <= d; b++) {
            const x = b / d;
            const F = H4(a, l, r, x) * t;
            m.push([x * e, F + f * .55]);
            C.push([x * e, F - f * .22]);
        }
        c.push({ sPts: m, hPts: C, sw: f * 1.15, hw: f * .65, sop: (.09 + .08 * h.o0) * p, hop: (.07 + .07 * h.o1) * p });
    }
    return c;
}
const B0 = .5;
const E0 = .016;
const S0 = .11;
function jl(e?: any) {
    const t = e[Math.min(e.length - 1, Math.round((e.length - 1) * .55))];
    return me(t, "#000000", .05);
}
const _4 = (e?: any) => Math.round(14 + Math.max(0, Math.min(100, e)) / 100 * 22);
const kl = (e?: any, t?: any) => .02 + .98 * Math.pow(1 - (e + .5) / t, 1.5);
function Ll(e?: any) {
    const t = G4(40503 ^ Math.imul(e + 1, 2654435761));
    return { a0: t(), f: 1 + Math.floor(t() * 4), p: t() * Math.PI * 2, t0: t(), o0: t(), o1: t(), df: 2 + Math.floor(t() * 4), dp: t() * Math.PI * 2 };
}
function H4(e?: any, t?: any, n?: any, o?: any) {
    const r = kl(e, t);
    const l = Ll(e);
    const c = (.004 + l.a0 * .016) * Math.pow(r, 1.2);
    return n + (1 - n - .004) * r + c * Math.sin(o * Math.PI * 2 * l.f + l.p);
}
function bc(e?: any, t?: any) {
    const n = .085 + .42 * Math.pow(t, 1.15);
    const o = Math.abs(e - B0) / n;
    return .24 + .76 * Math.exp(-Math.pow(o, 2.1));
}
function Il(e?: any, t?: any, n?: any, o?: any) {
    const r = o == null || Number.isNaN(o) ? .44 : o;
    const l = Math.min(e, t);
    const c = Math.max(0, Math.min(100, n));
    const d = _4(c);
    const a = .35 + c / 100 * .85;
    const u = l * .012;
    const h = l * .0075 / a;
    const p = Math.round(36 + c / 100 * 64);
    const f = G4(20973 ^ Math.round(n * 2654435));
    const m: any[] = [];
    const C = (x?: any, F?: any, S?: any, $?: any, D?: any, P?: any, y?: any) => {
        if (m.length >= Ea) {
            return;
        }
        let j;
        if (y != null) {
            j = y;
        }
        else {
            const v = .5 + f() * .32;
            j = v < .6 ? 0 : v < .74 ? 1 : 2;
        }
        m.push({ x: x * e, y: F * t, rx: $, ry: S, a: D, ci: P, sb: j });
    };
    for (let x = 0; x < d && m.length < Ea; x++) {
        const F = kl(x, d);
        const S = Ll(x);
        let $ = f() * .03;
        let D = 0;
        for (; $ < 1 && m.length < Ea && D < p;) {
            const P = .5 + .5 * Math.sin($ * Math.PI * 2 * S.df + S.dp);
            const y = bc($, F);
            const j = .55 + f() * f() * .85 + (f() < .07 ? f() * .35 : 0);
            const v = Math.max(.4, u * j * (.34 + .62 * Math.pow(F, .9)));
            const A = (.95 + (1 - P) * .9 + f() * .45) / a;
            if (f() < y * (.9 + .1 * P)) {
                const I = H4(x, d, r, $) + (f() - .5) * (u / l) * 1.3 * F;
                if (I > r && I < .995) {
                    const R = Mp(f, Math.min(1, y * (.55 + .45 * (1 - F))));
                    const [M, w] = yc[R];
                    const E = Math.min(1, (M + f() * (w - M)) * (.42 + .58 * y) * (.85 + .15 * P));
                    const k = Math.min(2.1, (1.05 + 1.1 * Math.pow(1 - F, 2)) * (.88 + f() * .35));
                    const B = v * k;
                    if (R <= 2) {
                        const L = 1.7 + f() * .6;
                        C($, I, v * L, B * L, E * (.14 + f() * .1), R, 0);
                    }
                    if (C($, I, v, B, E, R), R <= 1 && y > .7 && f() < .32) {
                        const L = v * (.36 + f() * .2);
                        C($, I, L * .36, L * (2.6 + f() * 1.8), Math.min(1, E * .85), 0, 0);
                        C($, I, L, L * (1.1 + f() * .3), Math.min(1, E * 1.4 + .18), 0, wp);
                    }
                    D++;
                }
            }
            $ += Math.max(h, 2 * v * A) / e;
        }
    }
    const b = Math.round((.15 + .85 * (c / 100)) * d * 16);
    for (let x = 0; x < b && m.length < Ea; x++) {
        const F = .02 + .98 * Math.pow(f(), 1.5);
        const S = r + (1 - r - .01) * F;
        if (S <= r) {
            continue;
        }
        const $ = f();
        const D = bc($, F);
        if (f() > D * .85) {
            continue;
        }
        const P = 4 + (f() < .3 ? 1 : 0);
        const [y, j] = yc[P];
        const v = Math.max(.35, u * (.15 + .55 * F) * (.4 + f() * .6));
        const A = Math.min(.72, (y + f() * (j - y)) * .8 * (.4 + .6 * D));
        C($, S, v, v * Math.min(1.9, 1 + (1 - F) * 1.1), A, P);
    }
    return m.sort((x?: any, F?: any) => x.a - F.a), m;
}
const Cn = 128;
let Vi: any = null;
function U4() {
    if (Vi) {
        return Vi;
    }
    const e = Cn;
    const t = document.createElement("canvas");
    t.width = t.height = e;
    const n = t.getContext("2d")!;
    const o = n.createImageData(e, e);
    const r = o.data;
    const l = (d?: any, a?: any) => {
        const u = Math.sin(d * 127.1 + a * 311.7) * 43758.5453;
        return u - Math.floor(u);
    };
    const c = 4;
    for (let d = 0; d < e; d++) {
        for (let a = 0; a < e; a++) {
            const u = a % c / c;
            const h = d % c / c;
            const p = (Math.floor(a / c) + Math.floor(d / c)) % 2 === 0;
            const f = Math.sin(u * Math.PI);
            const m = Math.sin(h * Math.PI);
            let C = p ? (m - .5) * .9 + (f - .5) * .25 : (f - .5) * .9 + (m - .5) * .25;
            C += (l(a, d) - .5) * .35;
            C += (l(Math.floor(a / 8), d) - .5) * .18;
            const b = Math.max(0, Math.min(255, 128 + C * 34));
            const x = (d * e + a) * 4;
            r[x] = r[x + 1] = r[x + 2] = b;
            r[x + 3] = 255;
        }
    }
    return n.putImageData(o, 0, 0), Vi = t, t;
}
const Ec = 110;
const F1 = { haze: 50, height: 50, sharp: 55, sun: 64, drift: 55, seed: 7 };
const Y1 = (e?: any) => ({ haze: (e == null ? void 0 : e.haze) ?? F1.haze, height: (e == null ? void 0 : e.height) ?? F1.height, sharp: (e == null ? void 0 : e.sharp) ?? F1.sharp, sun: (e == null ? void 0 : e.sun) ?? F1.sun, drift: (e == null ? void 0 : e.drift) ?? F1.drift, seed: (e == null ? void 0 : e.seed) ?? F1.seed });
const Mo = (e?: any, t?: any, n?: any, o?: any) => e <= 50 ? t + (n - t) * e / 50 : n + (o - n) * (e - 50) / 50;
function W4(e: any = Pe) {
    return 3 + Math.max(0, Math.min(100, e)) / 100 * 6;
}
function kp(e?: any) {
    const t = Math.sin(e) * 43758.5453;
    return t - Math.floor(t);
}
function vc(e?: any, t?: any) {
    const n = Math.floor(e);
    const o = e - n;
    const r = o * o * (3 - 2 * o);
    const l = (c?: any) => kp(c * 127.1 + t * 311.7);
    return l(n) + (l(n + 1) - l(n)) * r;
}
function Lp(e?: any, t?: any, n?: any, o: any = F1.sharp) {
    const r = 1.7 + t * .33;
    const l = t * 7.31 + 13.7;
    const c = o / 100;
    const d = (h?: any, p?: any) => {
        const f = vc(e * h + n, p) * 2 - 1;
        const m = 1 - Math.abs(f);
        const C = 1 - f * f;
        return C + (m - C) * c;
    };
    const a = .52 * d(r, l) + .3 * d(r * 2.15, l + 1.77) + .18 * d(r * 4.4, l + 3.31);
    const u = .55 + .45 * Math.pow(vc(e * 1.13 + n * .51, l + 5.2), 1.4);
    return Math.pow(Math.max(0, a), 1 + c * .9) * u;
}
function Rl(e?: any, t?: any, n: any = Pe, o: any = .42, r?: any) {
    const l = Y1(r);
    const c = W4(n);
    const d = Math.ceil(c - .001);
    const a = Math.max(.14, Math.min(.62, o)) * t;
    const u = t - a;
    const h = Mo(l.height, .35, 1, 1.9);
    const p = Mo(l.haze, .25, 1, 1.6);
    const f = l.seed * .73;
    const m: any[] = [];
    for (let b = 0; b < d; b++) {
        const x = Math.min(1, b / Math.max(1e-4, c - 1));
        const F = Math.max(0, Math.min(1, c - b));
        const S = a + Math.pow((b + 1) / c, 1.3) * u;
        const $ = (.12 + .26 * x) * u * h * 1.35;
        const D: any[] = [];
        for (let P = 0; P <= Ec; P++) {
            const y = P / Ec;
            D.push([y * e, S - $ * Lp(y, b, f, l.sharp)]);
        }
        m.push({ pts: D, top: S - $, base: S, t: x, fade: F });
    }
    const C: any[] = [];
    for (let b = 0; b < d; b++) {
        const x = m[b].base - (b === 0 ? a : m[b - 1].base);
        const F = b === 0;
        C.push({ cx: (b % 2 === 0 ? .32 : .68) * e + Math.sin(b * 2.1) * .06 * e, cy: m[b].base + (F ? x * .22 : 0), rx: .62 * e, ry: F ? Math.max(.085 * t, x * .95) : Math.max(.05 * t, x * .6), a: Math.min(.92, (.62 - .34 * m[b].t) * p) * m[b].fade });
    }
    return { ridges: m, veils: C, sun: { x: l.sun / 100 * e, y: Math.max(.1 * t, a - .11 * t), r: .052 * t }, hzY: a };
}
function V4(e?: any) {
    let t = `M${e[0][0].toFixed(1)},${e[0][1].toFixed(1)}`;
    for (let n = 0; n < e.length - 1; n++) {
        const o = e[Math.max(0, n - 1)];
        const r = e[n];
        const l = e[n + 1];
        const c = e[Math.min(e.length - 1, n + 2)];
        t += `C${(r[0] + (l[0] - o[0]) / 6).toFixed(1)},${(r[1] + (l[1] - o[1]) / 6).toFixed(1)} ${(l[0] - (c[0] - r[0]) / 6).toFixed(1)},${(l[1] - (c[1] - r[1]) / 6).toFixed(1)} ${l[0].toFixed(1)},${l[1].toFixed(1)}`;
    }
    return t;
}
function Nl(e?: any, t?: any, n?: any) {
    return `${V4(e.pts)}L${t},${n}L0,${n}Z`;
}
function $l(e?: any) {
    return V4(e.pts);
}
const Ol = (e?: any, t?: any, n: any = F1.haze) => me(D0(e, t, n), Io(e), .8);
const Bl = (e?: any) => .2 + .22 * e;
const Io = (e?: any) => e[1] ?? e[0];
function Dl(e?: any) {
    const t = a8(e);
    return mt(t) < .5 ? i8(t, .72) : me(t, "#FFFFFF", .35);
}
function D0(e?: any, t?: any, n: any = F1.haze) {
    const o = e.length > 2 ? e.slice(2) : e;
    const r = t * (o.length - 1);
    const l = Math.floor(r);
    const c = me(o[l], o[Math.min(o.length - 1, l + 1)], r - l);
    return me(c, Io(e), Math.min(.82, (1 - t) * Mo(n, .15, .42, .7)));
}
const Pl = (e?: any, t: any = F1.haze) => Math.min(.98, (.95 - .4 * e) * Mo(t, .85, 1, 1.12));
const Tl = (e: any = F1.haze) => Mo(e, .08, .26, .44);
const qs = (e?: any, t?: any) => (1 - e) * (1 - e) * .006 * t;
const Np = .3;
const v0 = .24;
const Ac = .22;
const $p = 1.5;
const Op: Record<string, number> = { sanfrancisco: 1, newyork: 1, paris: 1.18, london: 1.32, sydney: 1.15 };
function Gl(e?: any, t?: any, n?: any) {
    const o = j0[n];
    let r = e / o.w * Op[n];
    o.h * r < t * Ac && (r = Math.min(t * Ac / o.h, e / o.w * $p));
    const l = t - o.h * r;
    return { scale: r, topY: Math.max(l, t * Np), tx: (e - o.w * r) / 2 };
}
const Bp = (e?: any) => me(e[e.length - 1], "#12100E", .45);
const _l = (e?: any, t?: any) => me(e[e.length - 1], Bp(e), .28 + .62 * t);
// =====================================================================================
// Adaptación: lo que en el original es CSS o SVG (vista previa), pintado en canvas.
// =====================================================================================

/** Ancho de referencia (px CSS) de la vista previa del original: los px fijos del CSS escalan con el lienzo. */
const CSS_REF = 900;

/** [color CSS, posición 0..1 (en radiales puede pasar de 1)] */
type Stop = [string, number];

const num = (v: number | undefined, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const clampN = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Como CSS: una posición menor que la anterior se sube a la anterior. */
function fixStops(stops: Stop[]): Stop[] {
  let prev = -Infinity;
  return stops.map(([c, p]) => {
    const q = Math.max(prev, p);
    prev = q;
    return [c, q] as Stop;
  });
}

/** `in oklab`: entre cada par de stops hex intercala muestras mezcladas en OKLab (me). */
function oklabStops(stops: Stop[], steps = 24): Stop[] {
  const s = fixStops(stops);
  const out: Stop[] = [];
  for (let i = 0; i < s.length; i++) {
    out.push(s[i]);
    if (i < s.length - 1) {
      const [a, pa] = s[i];
      const [b, pb] = s[i + 1];
      if (pb > pa && a !== b) for (let k = 1; k < steps; k++) out.push([me(a, b, k / steps), pa + ((pb - pa) * k) / steps]);
    }
  }
  return out;
}

function addStops(g: CanvasGradient, stops: Stop[]) {
  for (const [c, p] of fixStops(stops)) g.addColorStop(clampN(p, 0, 1), c);
}

/** linear-gradient(<deg>, …) sobre la caja (x, y, w, h), con la línea de degradado de CSS. */
function fillCssLinear(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, deg: number, stops: Stop[]) {
  const a = (deg * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const len = Math.abs(w * dx) + Math.abs(h * dy);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const g = ctx.createLinearGradient(cx - (dx * len) / 2, cy - (dy * len) / 2, cx + (dx * len) / 2, cy + (dy * len) / 2);
  addStops(g, stops);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** radial-gradient(<rx> <ry> at <cx> <cy>, …) pintado exactamente sobre la caja (x, y, w, h). */
function fillCssRadial(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cx: number, cy: number, rx: number, ry: number, stops: Stop[]) {
  if (!(rx > 0) || !(ry > 0)) return;
  const s = fixStops(stops);
  const max = Math.max(1, s[s.length - 1][1]);
  const k = ry / rx;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, k);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * max);
  addStops(g, s.map(([c, p]) => [c, p / max] as Stop));
  ctx.fillStyle = g;
  ctx.fillRect(x - cx, (y - cy) / k, w, h / k);
  ctx.restore();
}

/** conic-gradient(from <deg> at <cx> <cy>, …) con posiciones en vueltas (0..1). */
function fillCssConic(ctx: CanvasRenderingContext2D, w: number, h: number, fromDeg: number, cx: number, cy: number, stops: Stop[]) {
  const g = ctx.createConicGradient(((fromDeg - 90) * Math.PI) / 180, cx, cy);
  addStops(g, stops);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Colores en el centro de su banda (Es), como el `c` de yl(). */
const bandStops = (e: string[], divs: number[]): Stop[] => {
  const l = Es(e.length, divs);
  return e.map((c, i) => [c, l[i] / 100] as Stop);
};

/** `linear-gradient(<deg> in oklab, c)`: el fondo de LINEAR, SKYLINE, MIST y GLINT. */
const fillBandsOklab = (ctx: CanvasRenderingContext2D, w: number, h: number, e: string[], divs: number[], deg = 180) =>
  fillCssLinear(ctx, 0, 0, w, h, deg, oklabStops(bandStops(e, divs)));

const scratch: Record<string, HTMLCanvasElement> = {};
/** Canvas auxiliar w×h, limpio y con el estado por defecto. */
function layer(key: string, w: number, h: number): CanvasRenderingContext2D {
  const c = scratch[key] ?? (scratch[key] = document.createElement('canvas'));
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  const x = c.getContext('2d')!;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  x.filter = 'none';
  x.clearRect(0, 0, w, h);
  return x;
}

/** CSS `ease-in-out` = cubic-bezier(.42, 0, .58, 1). */
function easeInOut(x: number) {
  const bx = (s: number) => 3 * (1 - s) * (1 - s) * s * 0.42 + 3 * (1 - s) * s * s * 0.58 + s * s * s;
  const by = (s: number) => 3 * (1 - s) * s * s + s * s * s;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (bx(mid) < x) lo = mid;
    else hi = mid;
  }
  return by((lo + hi) / 2);
}
/** Progreso (0..1, ya suavizado) de una animación CSS `infinite alternate` de `dur` s a los `secs` s. */
function alternate(secs: number, dur: number) {
  if (!(dur > 0)) return 0;
  const p = Math.max(0, secs) / dur;
  const k = Math.floor(p);
  const f = p - k;
  return easeInOut(k % 2 === 0 ? f : 1 - f);
}

// ---------------------------------------------------------------- tipos CSS

/** LINEAR: linear-gradient(180deg in oklab, c). `angle` usa los grados de CSS (180 = el original). */
function drawLinearCss(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, deg: number) {
  fillBandsOklab(ctx, w, h, e, divs, deg);
}

/** IOS: brillo radial blanco arriba a la izquierda sobre un linear 135deg con mezclas suaves (m1). */
function drawIosCss(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number) {
  const l = Es(e.length, divs).map((a: number) => a / 100);
  fillCssLinear(ctx, 0, 0, w, h, 135, m1(e, l, 6, !0) as Stop[]);
  fillCssRadial(ctx, 0, 0, w, h, w * 0.12, h * 0.08, w * 0.9, h * 0.7, [
    ['rgba(255,255,255,0.22)', 0],
    ['rgba(255,255,255,0)', 0.6],
  ]);
}

/** CIRCLE: radial-gradient(circle closest-side at 50% 50%, m1(e, N0(l)) a h·o8). */
function drawCircleCss(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, cxPct: number, cyPct: number, radiusPct: number) {
  const d = N0(Es(e.length, divs).map((u: number) => u / 100));
  const stops = (m1(e, d, 6, !0) as Stop[]).map(([c, p]) => [c, p * o8] as Stop);
  const cx = (cxPct / 100) * w;
  const cy = (cyPct / 100) * h;
  const r = Math.max(0, Math.min(cx, w - cx, cy, h - cy)) * (radiusPct / 100);
  if (r <= 0) {
    ctx.fillStyle = e[e.length - 1];
    ctx.fillRect(0, 0, w, h);
    return;
  }
  fillCssRadial(ctx, 0, 0, w, h, cx, cy, r, r, stops);
}

/** ANGULAR: conic-gradient(from 210deg at 50% 50% in oklab, B4(e, l)) — ida 0..180° y vuelta en espejo. */
function drawAngularCss(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, fromDeg: number, cxPct: number, cyPct: number) {
  const l = Es(e.length, divs);
  const s: Stop[] = [];
  for (let i = 0; i < e.length; i++) s.push([e[i], (l[i] * 1.8) / 360]);
  for (let i = e.length - 2; i >= 0; i--) s.push([e[i], (360 - l[i] * 1.8) / 360]);
  fillCssConic(ctx, w, h, fromDeg, (cxPct / 100) * w, (cyPct / 100) * h, oklabStops(s));
}

/**
 * AIR: una radial elíptica por color (el primero arriba) sobre un fondo liso Tr(e);
 * la superficie lleva blur(18px + soften) y scale(1 + (18 + soften)/200).
 * `spread` (100 = original) escala los radios.
 */
function drawAirCss(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, px: number) {
  const e = state.colors;
  const divs = state.stops;
  const mesh = (state.points ?? []).map(([x, y]) => [x * 100, y * 100]);
  const spread = num(state.params.spread, 100) / 100;
  const base = Tr(e);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  const L = layer('air', w, h);
  L.fillStyle = base;
  L.fillRect(0, 0, w, h);
  for (let i = e.length - 1; i >= 0; i--) {
    const u = e[i];
    const [p, f] = R0(i, mesh);
    const [m, C] = wn[i % wn.length];
    const b = Gr(In(e.length, divs, i)) * spread;
    fillCssRadial(L, 0, 0, w, h, (p / 100) * w, (f / 100) * h, ((m * b) / 100) * w, ((C * b) / 100) * h, [
      [u, 0],
      [u, Dr / 100],
      [`${u}00`, Pr / 100],
    ]);
  }
  const T = 18 + (state.soften ?? 0);
  const sc = 1 + T / 200;
  ctx.save();
  ctx.filter = `blur(${(18 * px).toFixed(2)}px)`;
  ctx.translate(w / 2, h / 2);
  ctx.scale(sc, sc);
  ctx.translate(-w / 2, -h / 2);
  ctx.drawImage(L.canvas, 0, 0);
  ctx.restore();
}

// ---------------------------------------------------------------- tipos con capas DOM/SVG

/** ARCH: fondo crema, banda con dos halos (.jg-arch-band + :before) y cúpula (.jg-arch-dome + :after + sombras inset). */
function drawArchCss(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, px: number) {
  ctx.fillStyle = kn;
  ctx.fillRect(0, 0, w, h);
  const t = e[e.length - 1];
  const n = e[Math.max(0, e.length - 2)];
  // .jg-arch-band { top: 62%; bottom: 0 } — capas de Ep(e), la primera queda arriba.
  const by = h * (D4 + P4);
  const bh = h - by;
  fillCssRadial(ctx, 0, by, w, bh, w / 2, by, F0 * w, El * bh, [
    [We(n, 0.26), 0],
    [We(n, 0), 0.8],
  ]);
  fillCssRadial(ctx, 0, by, w, bh, w / 2, by, x0 * w, bl * bh, [
    [We(me(t, '#FFFFFF', 0.35), 0.72), 0],
    [We(t, 0.28), 0.38],
    [We(t, 0), 0.72],
  ]);
  // .jg-arch-band:before { height: 42%; radial-gradient(64% 80% at 50% 0%, rgba(255,255,255,.12), transparent 66%) }
  fillCssRadial(ctx, 0, by, w, bh * 0.42, w / 2, by, 0.64 * w, 0.8 * bh * 0.42, [
    ['rgba(255,255,255,0.12)', 0],
    ['rgba(255,255,255,0)', 0.66],
  ]);
  // .jg-arch-dome { left/right 2.5%; top 4%; height 58%; border-radius 50% 50% 0 0 / 100% 100% 0 0 }
  const dx = w * y0;
  const dw = w * (1 - 2 * y0);
  const dy = h * D4;
  const dh = h * P4;
  const dome = (oy: number) => {
    const p = new Path2D();
    p.ellipse(dx + dw / 2, dy + dh + oy, dw / 2, dh, 0, Math.PI, 0);
    p.closePath();
    return p;
  };
  const shape = dome(0);
  ctx.save();
  ctx.clip(shape);
  fillCssRadial(ctx, dx, dy, dw, dh, dx + dw / 2, dy + dh, 1.16 * dw, 1.16 * dh, oklabStops(Sl(e, divs) as Stop[]));
  // box-shadow: inset 0 1px #ffffff47, inset 0 -1px #ffffff29
  for (const [off, col] of [
    [px, 'rgba(255,255,255,0.278)'],
    [-px, 'rgba(255,255,255,0.161)'],
  ] as [number, string][]) {
    const ring = new Path2D();
    ring.addPath(shape);
    ring.addPath(dome(off));
    ctx.fillStyle = col;
    ctx.fill(ring, 'evenodd');
  }
  // .jg-arch-dome:after { left/right 10%; bottom -1px; height 32%; radial-gradient(70% 100% at 50% 100%, rgba(255,255,255,.1), transparent 72%) }
  const aw = dw * 0.8;
  const ah2 = dh * 0.32;
  const ax = dx + dw * 0.1;
  const ay = dy + dh + px - ah2;
  fillCssRadial(ctx, ax, ay, aw, ah2, ax + aw / 2, ay + ah2, 0.7 * aw, ah2, [
    ['rgba(255,255,255,0.1)', 0],
    ['rgba(255,255,255,0)', 0.72],
  ]);
  ctx.restore();
}

/** CUBE: color de fondo bo() y un div por escalón (O0), cada uno con blur(9px · soft/50). */
function drawCubeCss(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, cube: any, px: number) {
  ctx.fillStyle = bo(e, cube);
  ctx.fillRect(0, 0, w, h);
  const blur = Rh * Eo(cube) * px;
  for (const M of O0(e, divs, cube)) {
    const bw = (M.szx / 100) * w;
    const bh = (M.szy / 100) * h;
    ctx.filter = blur > 0 ? `blur(${blur.toFixed(2)}px)` : 'none';
    ctx.fillStyle = M.color;
    ctx.fillRect((M.cx / 100) * w - bw / 2, (M.cy / 100) * h - bh / 2, bw, bh);
  }
  ctx.filter = 'none';
}

/** Transformación del SVG `viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"`. */
function slice100(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const R = Math.max(w, h) / 100;
  ctx.translate((w - 100 * R) / 2, (h - 100 * R) / 2);
  ctx.scale(R, R);
}

/** BEEHIVE (ju): panal "hive" con bisel/hueco/borde, o "mosaic" de hexágonos planos. */
function drawBeehiveSvg(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, size: number, mosaic: boolean) {
  ctx.fillStyle = e[0];
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  slice100(ctx, w, h);
  ctx.lineJoin = 'round';
  if (mosaic) {
    const M = ll(size);
    const hw = (Math.sqrt(3) / 2) * M.s;
    const half = M.s / 2;
    ctx.lineWidth = 0.35;
    const hex = (B: any) => {
      ctx.beginPath();
      ctx.moveTo(B.cx + M.s, B.cy);
      ctx.lineTo(B.cx + half, B.cy - hw);
      ctx.lineTo(B.cx - half, B.cy - hw);
      ctx.lineTo(B.cx - M.s, B.cy);
      ctx.lineTo(B.cx - half, B.cy + hw);
      ctx.lineTo(B.cx + half, B.cy + hw);
      ctx.closePath();
    };
    for (const B of cl(e, divs, M)) {
      hex(B);
      const c = Ve(B.rgb);
      ctx.fillStyle = c;
      ctx.strokeStyle = c;
      ctx.fill();
      ctx.stroke();
      const T = il[rl(B.col, B.row)];
      const G = ctx.createLinearGradient(B.cx - M.s + T[0] * 2 * M.s, B.cy - hw + T[1] * 2 * hw, B.cx - M.s + T[2] * 2 * M.s, B.cy - hw + T[3] * 2 * hw);
      G.addColorStop(0, `rgba(255,255,255,${Mn})`);
      G.addColorStop(0.48, 'rgba(255,255,255,0)');
      G.addColorStop(0.58, 'rgba(0,0,0,0)');
      G.addColorStop(1, `rgba(0,0,0,${Mn})`);
      hex(B);
      ctx.fillStyle = G;
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  const M = ol(size);
  const cells = al(e, divs, M);
  const hex = (x: number, y: number, k: number) => {
    const L = (M.w / 2) * k;
    const T = (M.s / 2) * k;
    const G = M.s * k;
    ctx.beginPath();
    ctx.moveTo(x, y - G);
    ctx.lineTo(x + L, y - T);
    ctx.lineTo(x + L, y + T);
    ctx.lineTo(x, y + G);
    ctx.lineTo(x - L, y + T);
    ctx.lineTo(x - L, y - T);
    ctx.closePath();
  };
  // Cuatro grupos como en el SVG: relleno, bisel, hueco y borde.
  for (const E of cells) {
    hex(E.cx, E.cy, 1);
    ctx.fillStyle = Ve(E.rgb);
    ctx.fill();
  }
  for (const E of cells) {
    const k = ctx.createLinearGradient(E.cx, E.cy - M.s, E.cx, E.cy + M.s);
    k.addColorStop(0, 'rgba(255,255,255,0.20)');
    k.addColorStop(0.46, 'rgba(255,255,255,0)');
    k.addColorStop(0.56, 'rgba(0,0,0,0)');
    k.addColorStop(1, 'rgba(0,0,0,0.24)');
    hex(E.cx, E.cy, 1);
    ctx.fillStyle = k;
    ctx.fill();
  }
  for (const E of cells) {
    const B = ctx.createLinearGradient(E.cx, E.cy - M.s * ms, E.cx, E.cy + M.s * ms);
    B.addColorStop(0, 'rgba(0,0,0,0.34)');
    B.addColorStop(0.52, 'rgba(0,0,0,0.06)');
    B.addColorStop(1, 'rgba(255,255,255,0.14)');
    hex(E.cx, E.cy, ms);
    ctx.fillStyle = B;
    ctx.fill();
  }
  ctx.lineWidth = M.s * 0.07;
  for (const E of cells) {
    const L = ctx.createLinearGradient(E.cx, E.cy - M.s * ms, E.cx, E.cy + M.s * ms);
    L.addColorStop(0, 'rgba(255,255,255,0.40)');
    L.addColorStop(0.55, 'rgba(255,255,255,0.10)');
    L.addColorStop(1, 'rgba(255,255,255,0)');
    hex(E.cx, E.cy, ms);
    ctx.strokeStyle = L;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * BALLS (ku): fondo linear-gradient(135deg in oklab, c) y cuatro capas SVG de círculos
 * (sombra, cuerpo, rebote, brillo) mezcladas con mix-blend-mode; "concave" son hoyuelos de golf.
 */
function drawBallsSvg(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, size: number, concave: boolean) {
  fillBandsOklab(ctx, w, h, e, divs, 135);
  const g = vo(size);
  const pts = dl(g);
  type Circle = { cx: number; cy: number; r: number };
  const body: Circle[] = pts.map((p: any) => ({ cx: p.cx, cy: p.cy, r: g.r }));
  const dimple: Circle[] = pts.map((p: any) => ({ cx: p.cx, cy: p.cy, r: g.step * 0.55 }));
  // radialGradient en objectBoundingBox: centro y radio relativos al cuadrado 2r del círculo.
  const grad = (L: CanvasRenderingContext2D, c: Circle, fx: number, fy: number, fr: number, stops: Stop[]) => {
    const x = c.cx + (fx - 0.5) * 2 * c.r;
    const y = c.cy + (fy - 0.5) * 2 * c.r;
    const G = L.createRadialGradient(x, y, 0, x, y, fr * 2 * c.r);
    for (const [col, p] of stops) G.addColorStop(p, col);
    return G;
  };
  const svgLayer = (mode: GlobalCompositeOperation, circles: Circle[], fx: number, fy: number, fr: number, stops: Stop[]) => {
    const L = layer('balls', w, h);
    slice100(L, w, h);
    for (const c of circles) {
      L.beginPath();
      L.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
      L.fillStyle = grad(L, c, fx, fy, fr, stops);
      L.fill();
    }
    ctx.save();
    ctx.globalCompositeOperation = mode;
    ctx.drawImage(L.canvas, 0, 0);
    ctx.restore();
  };
  if (concave) {
    svgLayer('overlay', dimple, 0.5, 0.5, 0.74, [['rgba(0,0,0,0.16)', 0], ['rgba(0,0,0,0.03)', 0.54], ['rgba(0,0,0,0)', 0.88]]);
    svgLayer('overlay', dimple, 0.3, 0.24, 0.78, [['rgba(0,0,0,0.30)', 0], ['rgba(0,0,0,0.08)', 0.44], ['rgba(0,0,0,0)', 0.8]]);
    svgLayer('screen', dimple, 0.73, 0.78, 0.82, [['rgba(255,255,255,0.30)', 0], ['rgba(255,255,255,0.06)', 0.52], ['rgba(255,255,255,0)', 1]]);
    svgLayer('screen', dimple, 0.5, 0.5, 0.5, [['rgba(255,255,255,0)', 0.76], ['rgba(255,255,255,0.08)', 0.92], ['rgba(255,255,255,0)', 1]]);
    return;
  }
  const drop: Circle[] = pts.map((p: any) => ({ cx: p.cx + g.step * 0.08, cy: p.cy + g.step * 0.12, r: g.r * 0.95 }));
  svgLayer('source-over', drop, 0.5, 0.5, 0.5, [['rgba(0,0,0,0.20)', 0], ['rgba(0,0,0,0.144)', 0.62], ['rgba(0,0,0,0)', 1]]);
  svgLayer('overlay', body, 0.3, 0.3, 0.8, [
    ['rgba(255,255,255,0.55)', 0],
    ['rgba(255,255,255,0.15)', 0.22],
    ['rgba(0,0,0,0)', 0.46],
    ['rgba(0,0,0,0.28)', 0.78],
    ['rgba(0,0,0,0.44)', 1],
  ]);
  svgLayer('screen', body, 0.7, 0.76, 0.34, [['rgba(255,255,255,0.12)', 0], ['rgba(255,255,255,0.042)', 0.7], ['rgba(255,255,255,0)', 1]]);
  svgLayer('screen', body, 0.32, 0.28, 0.12, [['rgba(255,255,255,0.85)', 0], ['rgba(255,255,255,0.4)', 0.45], ['rgba(255,255,255,0)', 1]]);
}

/** GLINT (jp + .jg-glint-weave): agua al atardecer con línea de horizonte, ondas y destellos. */
function drawGlintSvg(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, scale: number, horizon: number, px: number) {
  fillBandsOklab(ctx, w, h, e, divs);
  const weave = (alpha: number) => {
    const pat = ctx.createPattern(U4(), 'repeat');
    if (!pat) return;
    if (px !== 1) pat.setTransform(new DOMMatrix().scale(px));
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  };
  weave(1);
  const pal = b0(e);
  const y = horizon * h;
  // <rect fill="url(#wl)"> línea de agua
  {
    const G = ctx.createLinearGradient(0, y, 0, y + h * E0);
    const c = jl(e);
    G.addColorStop(0, We(c, 0.16));
    G.addColorStop(1, We(c, 0));
    ctx.fillStyle = G;
    ctx.fillRect(0, y, w, h * E0);
  }
  // <rect fill="url(#shim)" filter="url(#shb)"> reflejo bajo el horizonte
  {
    const rx0 = 0;
    const ry0 = y - h * 0.004;
    const rw = w;
    const rh = h * S0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx0 - rw * 0.1, ry0 - rh * 0.1, rw * 1.2, rh * 1.2);
    ctx.clip();
    ctx.filter = `blur(${(h * 0.006).toFixed(2)}px)`;
    fillCssRadial(ctx, rx0, ry0, rw, rh, rx0 + B0 * rw, ry0, 0.46 * rw, 0.46 * rh, [
      [We(pal[0], 0.5), 0],
      [We(pal[1], 0.22), 0.35],
      [We(pal[2], 0), 1],
    ]);
    ctx.restore();
  }
  // <g filter="url(#wvb)"> ondas: sombras y luces, desenfocadas juntas
  {
    const L = layer('glint', w, h);
    L.lineCap = 'round';
    const waves = Ml(w, h, scale, horizon);
    const dark = me(e[e.length - 1], '#000000', 0.22);
    const line = (pts: number[][], col: string, lw: number, a: number) => {
      L.globalAlpha = Number(a.toFixed(3));
      L.strokeStyle = col;
      L.lineWidth = lw;
      L.beginPath();
      pts.forEach(([px2, py], i) => (i === 0 ? L.moveTo(px2, py) : L.lineTo(px2, py)));
      L.stroke();
    };
    for (const H of waves) line(H.sPts, dark, H.sw, H.sop);
    for (const H of waves) line(H.hPts, pal[2], H.hw, H.hop);
    ctx.save();
    ctx.filter = `blur(${(h * 0.006).toFixed(2)}px)`;
    ctx.drawImage(L.canvas, 0, 0);
    ctx.restore();
  }
  // <ellipse fill="url(#g{ci}_{sb})" opacity={a}> destellos
  const rgb = pal.map((c: string) => Qe(c));
  for (const S of Il(w, h, scale, horizon)) {
    const [r, g, b] = rgb[S.ci];
    const inner = wl[S.sb];
    ctx.save();
    ctx.translate(S.x, S.y);
    ctx.scale(1, S.ry / S.rx);
    const G = ctx.createRadialGradient(0, 0, 0, 0, 0, S.rx);
    G.addColorStop(0, `rgba(${r},${g},${b},${S.a})`);
    G.addColorStop(inner, `rgba(${r},${g},${b},${S.a})`);
    G.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = G;
    ctx.beginPath();
    ctx.arc(0, 0, S.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  weave(0.4);
}

/**
 * MIST (Rp): sol, cordilleras con degradado y desenfoque por distancia, y velos de niebla
 * que derivan (jg-mist-drift) y respiran (jg-mist-breathe) con `secs` segundos de animación.
 */
function drawMistSvg(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, scale: number, horizon: number, mist: any, secs: number) {
  const p = Y1(mist);
  const M = Rl(w, h, scale, horizon, p);
  const D = Io(e);
  const [E, k, B] = Qe(D);
  fillBandsOklab(ctx, w, h, e, divs);
  const P = Dl(e);
  const [G, H, W] = Qe(P);
  const halo = ctx.createRadialGradient(M.sun.x, M.sun.y, 0, M.sun.x, M.sun.y, M.sun.r * 3.4);
  halo.addColorStop(0, `rgba(${G},${H},${W},0.4)`);
  halo.addColorStop(1, `rgba(${G},${H},${W},0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(M.sun.x - M.sun.r * 3.4, M.sun.y - M.sun.r * 3.4, M.sun.r * 6.8, M.sun.r * 6.8);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = P;
  ctx.beginPath();
  ctx.arc(M.sun.x, M.sun.y, M.sun.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  const pace = 1.7 - (1.4 * p.drift) / 100;
  const ampK = 0.02 + (0.08 * p.drift) / 100;
  for (let A = 0; A < M.ridges.length; A++) {
    const Y = M.ridges[A];
    const I = D0(e, Y.t, p.haze);
    const fill = ctx.createLinearGradient(0, Y.top, 0, Y.base);
    fill.addColorStop(0, I);
    fill.addColorStop(0.45, me(I, D, 0.16));
    fill.addColorStop(1, me(I, D, Pl(Y.t, p.haze)));
    const blur = qs(Y.t, h);
    ctx.save();
    if (blur > 0.4) ctx.filter = `blur(${blur.toFixed(2)}px)`;
    ctx.globalAlpha = Y.fade;
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(Nl(Y, w, h)));
    ctx.globalAlpha = Number(Bl(Y.t).toFixed(3)) * Y.fade;
    ctx.strokeStyle = Ol(e, Y.t, p.haze);
    ctx.lineWidth = Math.max(1, h * 0.0035);
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D($l(Y)));
    ctx.restore();
    // velo: translate(±amp) en (30 + 9A)·pace s y opacidad .6a→a en el 55 % de ese tiempo
    const z = M.veils[A];
    const dur = (30 + A * 9) * pace;
    const amp = (A % 2 === 0 ? 1 : -1) * w * ampK;
    const dx = -amp + 2 * amp * alternate(secs, dur);
    const a = z.a * (0.6 + 0.4 * alternate(secs, dur * 0.55)) * Y.fade;
    ctx.save();
    ctx.translate(z.cx + dx, z.cy);
    ctx.scale(1, z.ry / z.rx);
    const veil = ctx.createRadialGradient(0, 0, 0, 0, 0, z.rx);
    veil.addColorStop(0, `rgba(${E},${k},${B},${(0.9 * a).toFixed(3)})`);
    veil.addColorStop(0.55, `rgba(${E},${k},${B},${(0.42 * a).toFixed(3)})`);
    veil.addColorStop(1, `rgba(${E},${k},${B},0)`);
    ctx.fillStyle = veil;
    ctx.fillRect(-z.rx, -z.rx, z.rx * 2, z.rx * 2);
    ctx.restore();
  }
  const air = ctx.createLinearGradient(0, h * 0.86, 0, h);
  air.addColorStop(0, `rgba(${E},${k},${B},0)`);
  air.addColorStop(1, `rgba(${E},${k},${B},${Tl(p.haze).toFixed(3)})`);
  ctx.fillStyle = air;
  ctx.fillRect(0, h * 0.86, w, h * 0.14);
}

/** SKYLINE (Dp): cielo, capas de edificios teñidas por profundidad (_l) y bruma al pie. */
function drawSkylineSvg(ctx: CanvasRenderingContext2D, e: string[], divs: number[], w: number, h: number, city: SkylineCityId) {
  fillBandsOklab(ctx, w, h, e, divs);
  const M = j0[city];
  const g = Gl(w, h, city);
  const m = M.t.match(/translate\(([-\d.]+),([-\d.]+)\)\s*scale\(([\d.]+)\)/);
  for (const L of M.layers) {
    ctx.save();
    ctx.translate(g.tx, g.topY);
    ctx.scale(g.scale, g.scale);
    if (m) {
      ctx.translate(parseFloat(m[1]), parseFloat(m[2]));
      ctx.scale(parseFloat(m[3]), parseFloat(m[3]));
    }
    ctx.fillStyle = _l(e, L.z);
    for (const P of L.p) ctx.fill(new Path2D(P.d), P.e ? 'evenodd' : 'nonzero');
    ctx.restore();
  }
  const hz = M.h * g.scale * v0;
  const G = ctx.createLinearGradient(0, h - hz, 0, h);
  const [r, gg, b] = Qe(e[e.length - 1]);
  G.addColorStop(0, `rgba(${r},${gg},${b},0)`);
  G.addColorStop(1, `rgba(${r},${gg},${b},0.32)`);
  ctx.fillStyle = G;
  ctx.fillRect(0, h - hz, w, hz);
}

// ---------------------------------------------------------------- mapeo de parámetros

const PIXEL_STYLES = ['quilt', 'orbs', 'glass'] as const;

/** Mis `blocks` (cantidad) → `size` 0..100 del original, según la fórmula de cada estilo (Qr / qr / Jr). */
function blocksToSize(style: (typeof PIXEL_STYLES)[number], blocks: number | undefined) {
  if (blocks == null || !Number.isFinite(blocks)) return Pe;
  const s = style === 'glass' ? (blocks - 6) / 0.08 : style === 'orbs' ? (blocks - 8) / 0.12 : (blocks - 8) / 0.1;
  return clampN(s, 0, 100);
}

/** Mis `tiles` (piezas por lado) → `size` 0..100 de GLASSY (l4: 4 + .09·size). */
const tilesToSize = (tiles: number | undefined) => (tiles == null || !Number.isFinite(tiles) ? Pe : clampN((tiles - 4) / 0.09, 0, 100));

/** Renderers canvas del original: se dibujan a resolución reducida (tope maxRes) y se escalan a w×h. */
function drawScaled(ctx: CanvasRenderingContext2D, w: number, h: number, maxRes: number, draw: (c: CanvasRenderingContext2D, rw: number, rh: number) => void) {
  const k = Math.min(1, maxRes / Math.max(w, h));
  const rw = Math.max(1, Math.round(w * k));
  const rh = Math.max(1, Math.round(h * k));
  if (rw === w && rh === h) {
    draw(ctx, w, h);
    return;
  }
  const L = layer('scaled', rw, rh);
  draw(L, rw, rh);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(L.canvas, 0, 0, rw, rh, 0, 0, w, h);
}

// ---------------------------------------------------------------- entrada

/**
 * Port del lote B del Gradient Builder original: PIXEL, GLASSY (GLASS), CUBE (BLOCKS), BEEHIVE, BALLS,
 * GLINT, MIST, SKYLINE, IOS, ARCH, CNOISE (NOISE), AIR (MESH), LINEAR, CIRCLE (RADIAL) y ANGULAR (CONIC).
 * `t` es el reloj del original (arranca en 20.75 y avanza speed/100·1.2 por segundo).
 * Devuelve false si el tipo no es de este lote.
 */
export function drawOriginalB(ctx: CanvasRenderingContext2D, state: GradientState, w: number, h: number, t: number, maxRes: number): boolean {
  const e = state.colors;
  if (!e.length) return false;
  const divs = state.stops;
  const p = state.params ?? {};
  const px = Math.max(w, h) / CSS_REF;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  try {
    switch (state.type) {
      case 'PIXEL': {
        const style = PIXEL_STYLES[clampN(Math.round(num(p.style, 0)), 0, 2)];
        const size = blocksToSize(style, p.blocks);
        drawScaled(ctx, w, h, maxRes, (c, rw, rh) => {
          if (style === 'glass') Z8(c, rw, rh, e, divs, t, size, num(p.fill, _t));
          else if (style === 'orbs') I8(c, rw, rh, e, divs, t, size, num(p.gap, Vr), num(p.round, Kr), num(p.glow, zr));
          else f8(c, rw, rh, e, divs, t, size, num(p.steps, Bt), num(p.weave, Gt));
        });
        break;
      }
      case 'GLASS': {
        const tile = ah[clampN(Math.round(num(p.shape, 0)), 0, ah.length - 1)].id;
        drawScaled(ctx, w, h, maxRes, (c, rw, rh) =>
          u4(c, rw, rh, e, divs, t, tilesToSize(p.tiles), num(p.spread, ys), num(p.cell, Fs), num(p.frost, Zs), tile, num(p.lens, 0), num(p.refract, qt)),
        );
        break;
      }
      case 'NOISE':
        drawScaled(ctx, w, h, maxRes, (c, rw, rh) => op(c, rw, rh, e, { angle: num(p.angle, z1.angle), stretch: num(p.stretch, z1.stretch), spread: num(p.spread, z1.spread) }));
        break;
      case 'BLOCKS': {
        const steps = num(p.steps, 0);
        const cube = {
          steps: steps >= 2 ? steps : 0,
          dir: num(p.direction, 0) === 1 ? 'in' : 'out',
          fx: num(p.x, 50),
          fy: num(p.y, 50),
          soft: num(p.edge, 50),
          w: num(p.width, 50),
          h: num(p.height, 50),
          zoom: num(p.zoom, 50),
          ox: num(p.ox, 50),
          oy: num(p.oy, 50),
        };
        drawCubeCss(ctx, e, divs, w, h, cube, px);
        break;
      }
      case 'BEEHIVE':
        drawBeehiveSvg(ctx, e, divs, w, h, num(p.cell, Pe), num(p.style, 0) === 1);
        break;
      case 'BALLS':
        drawBallsSvg(ctx, e, divs, w, h, num(p.size, Pe), num(p.style, 0) === 1);
        break;
      case 'GLINT':
        drawGlintSvg(ctx, e, divs, w, h, num(p.sparkles, Pe), num(p.horizon, 44) / 100, px);
        break;
      case 'MIST': {
        const scale = ((num(p.ranges, 6) - 3) / 6) * 100;
        const mist = { haze: num(p.haze, 50), height: num(p.peaks, 50), sharp: num(p.sharp, 55), sun: num(p.sun, 64), drift: num(p.drift, 55), seed: num(p.seed, 7) };
        drawMistSvg(ctx, e, divs, w, h, scale, num(p.horizon, 44) / 100, mist, Math.max(0, t - ge) / 0.12);
        break;
      }
      case 'SKYLINE':
        drawSkylineSvg(ctx, e, divs, w, h, SKYLINE_CITIES[clampN(Math.round(num(p.city, 0)), 0, SKYLINE_CITIES.length - 1)]);
        break;
      case 'IOS':
        drawIosCss(ctx, e, divs, w, h);
        break;
      case 'ARCH':
        drawArchCss(ctx, e, divs, w, h, px);
        break;
      case 'MESH':
        drawAirCss(ctx, state, w, h, px);
        break;
      case 'LINEAR':
        drawLinearCss(ctx, e, divs, w, h, num(p.angle, 180));
        break;
      case 'RADIAL':
        drawCircleCss(ctx, e, divs, w, h, num(p.x, 50), num(p.y, 50), num(p.radius, 100));
        break;
      case 'CONIC':
        drawAngularCss(ctx, e, divs, w, h, num(p.angle, 210), num(p.x, 50), num(p.y, 50));
        break;
      default:
        return false;
    }
  } finally {
    ctx.restore();
  }
  return true;
}
