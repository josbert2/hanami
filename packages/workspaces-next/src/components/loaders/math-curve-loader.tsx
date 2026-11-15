// MathCurveLoader from the ERP (resources/js/components/ui/MathCurveLoader.tsx): a curve drawn faintly with a trail of
// particles running along it. Ported as is; the only changes are a coarser path (it is drawn at ~16px, 480 steps per
// frame is wasted there) and a pause while the tab is hidden.
import { useRef, useEffect } from 'react';

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface CurveConfig {
    name: string;
    tag: string;
    rotate: boolean;
    particleCount: number;
    trailSpan: number;
    durationMs: number;
    rotationDurationMs: number;
    pulseDurationMs: number;
    strokeWidth: number;
    [key: string]: any;
    point(progress: number, detailScale: number, config: CurveConfig): { x: number; y: number };
}

// ─── Curvas ──────────────────────────────────────────────────────────────────

const curves: CurveConfig[] = [
    {
        name: 'original',
        tag: 'Custom Rose Trail',
        rotate: true, particleCount: 64, trailSpan: 0.38, durationMs: 4600,
        rotationDurationMs: 28000, pulseDurationMs: 4200, strokeWidth: 5.5,
        point(p, s) {
            const t = p * Math.PI * 2;
            return { x: 50 + (7 * Math.cos(t) - 3 * s * Math.cos(7 * t)) * 3.9, y: 50 + (7 * Math.sin(t) - 3 * s * Math.sin(7 * t)) * 3.9 };
        },
    },
    {
        name: 'thinking-five',
        tag: 'Custom Rose Trail',
        rotate: true, particleCount: 62, trailSpan: 0.38, durationMs: 4600,
        rotationDurationMs: 28000, pulseDurationMs: 4200, strokeWidth: 5.5,
        point(p, s) {
            const t = p * Math.PI * 2;
            return { x: 50 + (7 * Math.cos(t) - 3 * s * Math.cos(5 * t)) * 3.9, y: 50 + (7 * Math.sin(t) - 3 * s * Math.sin(5 * t)) * 3.9 };
        },
    },
    {
        name: 'thinking-nine',
        tag: 'Custom Rose Trail',
        rotate: true, particleCount: 68, trailSpan: 0.39, durationMs: 4700,
        rotationDurationMs: 30000, pulseDurationMs: 4200, strokeWidth: 5.5,
        point(p, s) {
            const t = p * Math.PI * 2;
            return { x: 50 + (7 * Math.cos(t) - 3 * s * Math.cos(9 * t)) * 3.9, y: 50 + (7 * Math.sin(t) - 3 * s * Math.sin(9 * t)) * 3.9 };
        },
    },
    {
        name: 'rose-orbit',
        tag: 'r = cos(kθ)',
        rotate: true, particleCount: 72, trailSpan: 0.42, durationMs: 5200,
        rotationDurationMs: 28000, pulseDurationMs: 4600, strokeWidth: 5.2,
        point(p, s) {
            const t = p * Math.PI * 2;
            const r = 7 - 2.7 * s * Math.cos(7 * t);
            return { x: 50 + Math.cos(t) * r * 3.9, y: 50 + Math.sin(t) * r * 3.9 };
        },
    },
    {
        name: 'rose-curve',
        tag: 'r = a cos(5θ)',
        rotate: true, particleCount: 78, trailSpan: 0.32, durationMs: 5400,
        rotationDurationMs: 28000, pulseDurationMs: 4600, strokeWidth: 4.5,
        point(p, s) {
            const t = p * Math.PI * 2;
            const a = 9.2 + s * 0.6;
            const r = a * (0.72 + s * 0.28) * Math.cos(5 * t);
            return { x: 50 + Math.cos(t) * r * 3.25, y: 50 + Math.sin(t) * r * 3.25 };
        },
    },
    {
        name: 'rose-two',
        tag: 'r = a cos(2θ)',
        rotate: true, particleCount: 74, trailSpan: 0.3, durationMs: 5200,
        rotationDurationMs: 28000, pulseDurationMs: 4300, strokeWidth: 4.6,
        point(p, s) {
            const t = p * Math.PI * 2;
            const a = 9.2 + s * 0.6;
            const r = a * (0.72 + s * 0.28) * Math.cos(2 * t);
            return { x: 50 + Math.cos(t) * r * 3.25, y: 50 + Math.sin(t) * r * 3.25 };
        },
    },
    {
        name: 'rose-three',
        tag: 'r = a cos(3θ)',
        rotate: true, particleCount: 76, trailSpan: 0.31, durationMs: 5300,
        rotationDurationMs: 28000, pulseDurationMs: 4400, strokeWidth: 4.6,
        point(p, s) {
            const t = p * Math.PI * 2;
            const a = 9.2 + s * 0.6;
            const r = a * (0.72 + s * 0.28) * Math.cos(3 * t);
            return { x: 50 + Math.cos(t) * r * 3.25, y: 50 + Math.sin(t) * r * 3.25 };
        },
    },
    {
        name: 'rose-four',
        tag: 'r = a cos(4θ)',
        rotate: true, particleCount: 78, trailSpan: 0.32, durationMs: 5400,
        rotationDurationMs: 28000, pulseDurationMs: 4500, strokeWidth: 4.6,
        point(p, s) {
            const t = p * Math.PI * 2;
            const a = 9.2 + s * 0.6;
            const r = a * (0.72 + s * 0.28) * Math.cos(4 * t);
            return { x: 50 + Math.cos(t) * r * 3.25, y: 50 + Math.sin(t) * r * 3.25 };
        },
    },
    {
        name: 'lissajous',
        tag: 'x = sin(at), y = sin(bt)',
        rotate: false, particleCount: 68, trailSpan: 0.34, durationMs: 6000,
        rotationDurationMs: 36000, pulseDurationMs: 5400, strokeWidth: 4.7,
        point(p, s) {
            const t = p * Math.PI * 2;
            const amp = 24 + s * 6;
            return { x: 50 + Math.sin(3 * t + Math.PI / 2) * amp, y: 50 + Math.sin(4 * t) * (amp * 0.92) };
        },
    },
    {
        name: 'lemniscate',
        tag: 'Bernoulli Lemniscate',
        rotate: false, particleCount: 70, trailSpan: 0.4, durationMs: 5600,
        rotationDurationMs: 34000, pulseDurationMs: 5000, strokeWidth: 4.8,
        point(p, s) {
            const t = p * Math.PI * 2;
            const scale = 20 + s * 7;
            const denom = 1 + Math.sin(t) ** 2;
            return { x: 50 + (scale * Math.cos(t)) / denom, y: 50 + (scale * Math.sin(t) * Math.cos(t)) / denom };
        },
    },
    {
        name: 'hypotrochoid',
        tag: 'Inner Spirograph',
        rotate: false, particleCount: 82, trailSpan: 0.46, durationMs: 7600,
        rotationDurationMs: 42000, pulseDurationMs: 6200, strokeWidth: 4.6,
        point(p, s) {
            const t = p * Math.PI * 2;
            const R = 8.2, r = 2.7 + s * 0.45, d = 4.8 + s * 1.2;
            return { x: 50 + ((R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t)) * 3.05, y: 50 + ((R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t)) * 3.05 };
        },
    },
    {
        name: 'spiral-three',
        tag: 'R=3, r=1, d=3',
        rotate: true, particleCount: 82, trailSpan: 0.34, durationMs: 4600,
        rotationDurationMs: 28000, pulseDurationMs: 4200, strokeWidth: 4.4,
        point(p, s) {
            const t = p * Math.PI * 2;
            const R = 3, r = 1, d = 3 + s * 0.25, scale = 2.2 + s * 0.45;
            return { x: 50 + ((R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t)) * scale, y: 50 + ((R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t)) * scale };
        },
    },
    {
        name: 'spiral-four',
        tag: 'R=4, r=1, d=3',
        rotate: true, particleCount: 84, trailSpan: 0.34, durationMs: 4600,
        rotationDurationMs: 28000, pulseDurationMs: 4200, strokeWidth: 4.4,
        point(p, s) {
            const t = p * Math.PI * 2;
            const R = 4, r = 1, d = 3 + s * 0.25, scale = 2.2 + s * 0.45;
            return { x: 50 + ((R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t)) * scale, y: 50 + ((R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t)) * scale };
        },
    },
    {
        name: 'spiral-five',
        tag: 'R=5, r=1, d=3',
        rotate: true, particleCount: 85, trailSpan: 0.34, durationMs: 4600,
        rotationDurationMs: 28000, pulseDurationMs: 4200, strokeWidth: 4.4,
        point(p, s) {
            const t = p * Math.PI * 2;
            const R = 5, r = 1, d = 3 + s * 0.25, scale = 2.2 + s * 0.45;
            return { x: 50 + ((R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t)) * scale, y: 50 + ((R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t)) * scale };
        },
    },
    {
        name: 'spiral-six',
        tag: 'R=6, r=1, d=3',
        rotate: true, particleCount: 86, trailSpan: 0.34, durationMs: 4600,
        rotationDurationMs: 28000, pulseDurationMs: 4200, strokeWidth: 4.4,
        point(p, s) {
            const t = p * Math.PI * 2;
            const R = 6, r = 1, d = 3 + s * 0.25, scale = 2.2 + s * 0.45;
            return { x: 50 + ((R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t)) * scale, y: 50 + ((R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t)) * scale };
        },
    },
    {
        name: 'butterfly',
        tag: 'Butterfly Curve',
        rotate: false, particleCount: 88, trailSpan: 0.32, durationMs: 9000,
        rotationDurationMs: 50000, pulseDurationMs: 7000, strokeWidth: 4.4,
        point(p, s) {
            const t = p * Math.PI * 12;
            const f = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) - Math.sin(t / 12) ** 5;
            const scale = 4.6 + s * 0.45;
            return { x: 50 + Math.sin(t) * f * scale, y: 50 + Math.cos(t) * f * scale };
        },
    },
    {
        // Forma hexagonal redondeada — inspirada en el logo OpenSys
        // Epitrocoide 6:1: x = a·cos(t) - b·cos(6t), y = a·sin(t) - b·sin(6t)
        // Con a >> b la curva no se cruza y forma un hexágono convexo suave.
        name: 'hexagon',
        tag: 'Rounded Hexagon',
        rotate: true, particleCount: 78, trailSpan: 0.24, durationMs: 5000,
        rotationDurationMs: 22000, pulseDurationMs: 3800, strokeWidth: 4.8,
        point(p, s) {
            const t = p * Math.PI * 2;
            const a = 7;
            const b = 1.6 + s * 0.9; // crece con el pulso: 2.1 → 2.5
            return {
                x: 50 + (a * Math.cos(t) - b * Math.cos(6 * t)) * 4.1,
                y: 50 + (a * Math.sin(t) - b * Math.sin(6 * t)) * 4.1,
            };
        },
    },
    {
        name: 'cardioid',
        tag: 'Cardioid',
        rotate: false, particleCount: 72, trailSpan: 0.36, durationMs: 6200,
        rotationDurationMs: 36000, pulseDurationMs: 5200, strokeWidth: 4.9,
        point(p, s) {
            const t = p * Math.PI * 2;
            const a = 8.4 + s * 0.8;
            const r = a * (1 - Math.cos(t));
            return { x: 50 + Math.cos(t) * r * 2.15, y: 50 + Math.sin(t) * r * 2.15 };
        },
    },
    {
        name: 'heart',
        tag: 'r = a(1 + cosθ)',
        // The curve spans y 9→55: centered and enlarged so it fills a small box.
        fit: 'translate(50 50) scale(1.6) translate(-50 -32)',
        rotate: false, particleCount: 74, trailSpan: 0.36, durationMs: 6200,
        rotationDurationMs: 36000, pulseDurationMs: 5200, strokeWidth: 4.9,
        point(p, s) {
            const t = p * Math.PI * 2;
            const a = 8.8 + s * 0.8;
            const r = a * (1 + Math.cos(t));
            return { x: 50 - Math.sin(t) * r * 2.15, y: 50 - Math.cos(t) * r * 2.15 };
        },
    },
    {
        name: 'spiral',
        tag: 'Archimedean Spiral',
        rotate: false, particleCount: 86, trailSpan: 0.28, durationMs: 7800,
        rotationDurationMs: 44000, pulseDurationMs: 6800, strokeWidth: 4.3,
        point(p, s) {
            const t = p * Math.PI * 2;
            const radius = 8 + (1 - Math.cos(t)) * (8.5 + s * 2.4);
            return { x: 50 + Math.cos(t * 4) * radius, y: 50 + Math.sin(t * 4) * radius };
        },
    },
    {
        name: 'fourier',
        tag: 'Fourier Curve',
        rotate: false, particleCount: 92, trailSpan: 0.31, durationMs: 8400,
        rotationDurationMs: 44000, pulseDurationMs: 6800, strokeWidth: 4.2,
        point(p, s) {
            const t = p * Math.PI * 2;
            const m = 1 + s * 0.16;
            return {
                x: 50 + 17 * Math.cos(t) + 7.5 * Math.cos(3 * t + 0.6 * m) + 3.2 * Math.sin(5 * t - 0.4),
                y: 50 + 15 * Math.sin(t) + 8.2 * Math.sin(2 * t + 0.25) - 4.2 * Math.cos(4 * t - 0.5 * m),
            };
        },
    },
];

export type CurveVariant = typeof curves[number]['name'];

// ─── Funciones matemáticas puras ─────────────────────────────────────────────

function normalizeProgress(p: number) {
    return ((p % 1) + 1) % 1;
}

function buildPath(config: CurveConfig, detailScale: number, steps = 160) {
    return Array.from({ length: steps + 1 }, (_, i) => {
        const pt = config.point(i / steps, detailScale, config);
        return `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`;
    }).join(' ');
}

function getParticle(config: CurveConfig, index: number, progress: number, detailScale: number) {
    const tailOffset = index / (config.particleCount - 1);
    const pt = config.point(normalizeProgress(progress - tailOffset * config.trailSpan), detailScale, config);
    const fade = Math.pow(1 - tailOffset, 0.56);
    return { x: pt.x, y: pt.y, radius: 0.9 + fade * 2.7, opacity: 0.04 + fade * 0.96 };
}

function getDetailScale(time: number, config: CurveConfig, phaseOffset: number) {
    const p = ((time + phaseOffset * config.pulseDurationMs) % config.pulseDurationMs) / config.pulseDurationMs;
    return 0.52 + ((Math.sin(p * Math.PI * 2 + 0.55) + 1) / 2) * 0.48;
}

function getRotation(time: number, config: CurveConfig, phaseOffset: number) {
    if (!config.rotate) return 0;
    return -(((time + phaseOffset * config.rotationDurationMs) % config.rotationDurationMs) / config.rotationDurationMs) * 360;
}

// ─── Componente ──────────────────────────────────────────────────────────────

interface MathCurveLoaderProps {
    variant?: CurveVariant;
    size?: number;
    color?: string;
    className?: string;
}

export function MathCurveLoader({
    variant = 'original',
    size = 100,
    color = 'currentColor',
    className,
}: MathCurveLoaderProps) {
    const svgRef = useRef<SVGSVGElement>(null);
    const rafRef = useRef<number>(0);
    const startTimeRef = useRef(performance.now());
    const phaseOffsetRef = useRef(Math.random());

    const config = (curves.find(c => c.name === variant) ?? curves[0]) as CurveConfig;

    useEffect(() => {
        const svg = svgRef.current;
        if (!svg) return;

        const SVG_NS = 'http://www.w3.org/2000/svg';

        // Limpiar SVG previo
        while (svg.firstChild) svg.removeChild(svg.firstChild);

        // Crear grupo, path y partículas
        const group = document.createElementNS(SVG_NS, 'g');
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('stroke', color);
        path.setAttribute('stroke-width', String(config.strokeWidth));
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        path.setAttribute('fill', 'none');
        path.setAttribute('opacity', '0.1');
        group.appendChild(path);

        const particles = Array.from({ length: config.particleCount }, () => {
            const circle = document.createElementNS(SVG_NS, 'circle');
            circle.setAttribute('fill', color);
            group.appendChild(circle);
            return circle;
        });

        svg.appendChild(group);

        startTimeRef.current = performance.now();
        phaseOffsetRef.current = Math.random();

        function tick(now: number) {
            if (document.hidden) {
                rafRef.current = requestAnimationFrame(tick);
                return;
            }
            const time = now - startTimeRef.current;
            const progress = ((time + phaseOffsetRef.current * config.durationMs) % config.durationMs) / config.durationMs;
            const detailScale = getDetailScale(time, config, phaseOffsetRef.current);
            const rotation = getRotation(time, config, phaseOffsetRef.current);

            group.setAttribute('transform', `rotate(${rotation} 50 50) ${config.fit ?? ''}`);
            path.setAttribute('d', buildPath(config, detailScale));

            particles.forEach((node, index) => {
                const p = getParticle(config, index, progress, detailScale);
                node.setAttribute('cx', p.x.toFixed(2));
                node.setAttribute('cy', p.y.toFixed(2));
                node.setAttribute('r', p.radius.toFixed(2));
                node.setAttribute('opacity', p.opacity.toFixed(3));
            });

            rafRef.current = requestAnimationFrame(tick);
        }

        rafRef.current = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(rafRef.current);
            while (svg.firstChild) svg.removeChild(svg.firstChild);
        };
    }, [variant, color]);

    return (
        <svg
            ref={svgRef}
            viewBox="0 0 100 100"
            fill="none"
            aria-hidden="true"
            width={size}
            height={size}
            className={className}
            style={{ overflow: 'visible', flexShrink: 0 }}
        />
    );
}
