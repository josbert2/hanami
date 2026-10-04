// Agent avatars (shared by the Agents library, its editor, the composer and the thread): a silhouette in one of
// nine shapes, painted like a gem, with eyes that carry the emotion. Rebuilt from a capture of boardui.com's agent
// editor; outlines are sampled into the same number of points so any shape can morph into any other.
const INK = "#111118";
const BROW = "#3a3a40";
const pill = (ctx, x, y, w, h, angle = 0) => {
  ctx.save(); ctx.translate(x, y); ctx.rotate((angle * Math.PI) / 180);
  const r = Math.min(w, h) / 2;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.fill(); ctx.restore();
};
const dot = (ctx, x, y, d) => { ctx.beginPath(); ctx.arc(x, y, d / 2, 0, Math.PI * 2); ctx.fill(); };
const stroke = (ctx, points, width, color = INK) => {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore();
};
const chevron = (ctx, x, y, w, h, width) => stroke(ctx, [[x - w / 2, y + h / 2], [x, y - h / 2], [x + w / 2, y + h / 2]], width);
const arc = (ctx, x, y, w, h, width, down = true) => {
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.quadraticCurveTo(x, y + (down ? h * 2 : -h * 2), x + w / 2, y); ctx.stroke(); ctx.restore();
};
const FACES = {
  neutral: (c, b) => { pill(c, 11, 17, 5.5, 14 * b); pill(c, 23, 17, 5.5, 14 * b); },
  happy: (c) => { chevron(c, 11, 17, 7, 3.6, 2.3); chevron(c, 23, 17, 7, 3.6, 2.3); },
  angry: (c) => { dot(c, 11, 19, 6); dot(c, 23, 19, 6); stroke(c, [[8.5, 13.2], [13.5, 15]], 1.2, BROW); stroke(c, [[25.5, 13.2], [20.5, 15]], 1.2, BROW); },
  thinking: (c, b) => { pill(c, 11, 18, 5.5, 9.5 * b); pill(c, 23, 18.5, 5, 7.5 * b); stroke(c, [[8.5, 12], [13.5, 12]], 1.3, BROW); stroke(c, [[20, 10], [26, 11]], 1.3, BROW); },
  shook: (c, b) => { pill(c, 13, 17, 7, 22 * b); pill(c, 21, 17, 7, 22 * b); stroke(c, [[10, 4.8], [13, 4.2], [16, 4.8]], 1.1, BROW); stroke(c, [[18, 4.8], [21, 4.2], [24, 4.8]], 1.1, BROW); },
  curious: (c, b) => { pill(c, 11, 17, 5, 13 * b, -6); pill(c, 23, 18, 5, 10 * b); stroke(c, [[8.5, 9.3], [11, 8.9], [13.5, 9.3]], 1.1, BROW); stroke(c, [[20.5, 11], [23, 10.6], [25.5, 11]], 1.1, BROW); },
  wink: (c, b) => { pill(c, 11, 17, 5, 12 * b, 5); pill(c, 23, 17, 6, 3); },
  sleepy: (c) => { pill(c, 11, 18, 6, 3); pill(c, 23, 18, 7, 3); },
  sad: (c) => { dot(c, 11, 19, 6); dot(c, 23, 19, 6); stroke(c, [[7, 15], [11, 13], [14, 12.5]], 1.4, BROW); stroke(c, [[27, 15], [23, 13], [20, 12.5]], 1.4, BROW); },
  worried: (c, b) => { pill(c, 11, 18, 4, 16 * b); pill(c, 23, 18, 4, 16 * b); stroke(c, [[8, 9], [13.5, 7]], 1.3, BROW); stroke(c, [[26, 9], [20.5, 7]], 1.3, BROW); },
  skeptical: (c, b) => { pill(c, 11, 18, 6, 3); pill(c, 23, 17, 6, 8 * b); stroke(c, [[8.5, 13.5], [13.5, 13.5]], 1.3, BROW); stroke(c, [[19.5, 10.5], [27, 9]], 1.3, BROW); },
  focused: (c) => { pill(c, 13, 19, 7, 4.5); pill(c, 21, 19, 7, 4.5); stroke(c, [[8.5, 14.5], [25.5, 14.5]], 1.3, "#8faf9f"); },
  excited: (c) => { chevron(c, 11, 18, 7.5, 5, 2.8); chevron(c, 23, 18, 7.5, 5, 2.8); stroke(c, [[7.5, 10.6], [17, 10.2], [26.5, 10.6]], 1.4); },
  calm: (c) => { arc(c, 11, 19, 7, 1.1, 2, false); arc(c, 23, 19, 7, 1.1, 2, false); },
  shy: (c, b) => { pill(c, 13.5, 20, 3, 7 * b, 10); pill(c, 20.5, 20.5, 3, 8 * b); },
  confused: (c, b) => { dot(c, 11, 17, 5); pill(c, 23, 17, 6, 18 * b, 17); stroke(c, [[8.5, 12], [13.5, 12]], 1.3, BROW); stroke(c, [[19, 6.5], [27, 8.5]], 1.3, BROW); },
};
const EMOTIONS = Object.keys(FACES);
const LABELS = { neutral: "Neutral", happy: "Feliz", angry: "Enojado", thinking: "Pensando", shook: "Impactado", curious: "Curioso", wink: "Guiño", sleepy: "Con sueño", sad: "Triste", worried: "Preocupado", skeptical: "Escéptico", focused: "Concentrado", excited: "Entusiasmado", calm: "Tranquilo", shy: "Tímido", confused: "Confundido" };
const drawFace = (ctx, emotion, size, blink = 1, offsetX = 0, offsetY = 0, scaleExtra = 1, squeezeY = 1) => {
  ctx.save(); const s = (size / 34) * scaleExtra; ctx.translate(size / 2 + offsetX, size / 2 + offsetY); ctx.scale(s, s * squeezeY); ctx.translate(-17, -17);
  ctx.fillStyle = INK; FACES[emotion](ctx, blink); ctx.restore();
};


const SHAPES = ["cloud", "diamond", "shield", "slender", "pocket", "petal", "flower", "star", "heart"];
const SHAPE_LABELS = { cloud: "Nube", diamond: "Diamante", shield: "Escudo", slender: "Delgada", pocket: "Bolsillo", petal: "Pétalo", flower: "Flor", star: "Estrella", heart: "Corazón" };
const shapePath = (shape, s) => {
  const p = new Path2D(); const c = s / 2;
  if (shape === "pocket") p.roundRect(s * 0.14, s * 0.12, s * 0.72, s * 0.78, [s * 0.36, s * 0.36, s * 0.2, s * 0.2]);
  else if (shape === "slender") p.roundRect(s * 0.27, s * 0.06, s * 0.46, s * 0.88, s * 0.23);
  else if (shape === "diamond") { p.moveTo(c, s * 0.06); p.quadraticCurveTo(s * 0.52, s * 0.08, s * 0.92, c); p.quadraticCurveTo(s * 0.52, s * 0.92, c, s * 0.94); p.quadraticCurveTo(s * 0.48, s * 0.92, s * 0.08, c); p.quadraticCurveTo(s * 0.48, s * 0.08, c, s * 0.06); }
  else if (shape === "shield") { p.moveTo(c, s * 0.06); p.bezierCurveTo(s * 0.7, s * 0.14, s * 0.86, s * 0.12, s * 0.88, s * 0.2); p.bezierCurveTo(s * 0.9, s * 0.6, s * 0.72, s * 0.84, c, s * 0.95); p.bezierCurveTo(s * 0.28, s * 0.84, s * 0.1, s * 0.6, s * 0.12, s * 0.2); p.bezierCurveTo(s * 0.14, s * 0.12, s * 0.3, s * 0.14, c, s * 0.06); }
  else if (shape === "cloud") { [[0.32, 0.56, 0.22], [0.5, 0.42, 0.26], [0.7, 0.55, 0.22], [0.5, 0.64, 0.24]].forEach(([x, y, r]) => { p.moveTo(x * s + r * s, y * s); p.arc(x * s, y * s, r * s, 0, Math.PI * 2); }); }
  else if (shape === "petal") { p.moveTo(c, s * 0.06); p.bezierCurveTo(s * 0.95, s * 0.2, s * 0.92, s * 0.82, c, s * 0.94); p.bezierCurveTo(s * 0.08, s * 0.82, s * 0.05, s * 0.2, c, s * 0.06); }
  else if (shape === "flower") { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; const x = c + Math.cos(a) * s * 0.22; const y = c + Math.sin(a) * s * 0.22; p.moveTo(x + s * 0.22, y); p.arc(x, y, s * 0.22, 0, Math.PI * 2); } p.moveTo(c + s * 0.28, c); p.arc(c, c, s * 0.28, 0, Math.PI * 2); }
  else if (shape === "star") { for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.27 : s * 0.46; const a = -Math.PI / 2 + (i * Math.PI) / 5; i ? p.lineTo(c + Math.cos(a) * r, c + 0.04 * s + Math.sin(a) * r) : p.moveTo(c + Math.cos(a) * r, c + 0.04 * s + Math.sin(a) * r); } p.closePath(); }
  else if (shape === "heart") { p.moveTo(c, s * 0.9); p.bezierCurveTo(s * 0.02, s * 0.56, s * 0.08, s * 0.12, c, s * 0.3); p.bezierCurveTo(s * 0.92, s * 0.12, s * 0.98, s * 0.56, c, s * 0.9); }
  return p;
};


const OUTLINE_POINTS = 160;
const AVATAR_SIZE = 162;
const MORPH_CENTER = [AVATAR_SIZE / 2, AVATAR_SIZE * 0.53];
const outlineOf = (() => {
  const probe = document.createElement("canvas").getContext("2d");
  const cache = new Map();
  return (shape) => {
    if (cache.has(shape)) return cache.get(shape);
    const path = shapePath(shape, AVATAR_SIZE);
    const points = [];
    for (let i = 0; i < OUTLINE_POINTS; i++) {
      const angle = -Math.PI / 2 + (i / OUTLINE_POINTS) * Math.PI * 2;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      let radius = 0;
      // Walk out along the ray; the outline is the last point still inside the silhouette.
      for (let r = 0; r < AVATAR_SIZE * 0.75; r += 0.5) {
        if (probe.isPointInPath(path, MORPH_CENTER[0] + dx * r, MORPH_CENTER[1] + dy * r)) radius = r;
      }
      points.push([MORPH_CENTER[0] + dx * radius, MORPH_CENTER[1] + dy * radius]);
    }
    cache.set(shape, points);
    return points;
  };
})();
// A smooth closed curve through the points (midpoint quadratics), so the morph never looks faceted.
const smoothPath = (points) => {
  const path = new Path2D();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(points.at(-1), points[0]);
  path.moveTo(start[0], start[1]);
  points.forEach((point, i) => { const next = mid(point, points[(i + 1) % points.length]); path.quadraticCurveTo(point[0], point[1], next[0], next[1]); });
  path.closePath();
  return path;
};


const GEMS = [["blue", [67, 126, 247], [0, 77, 233]], ["teal", [39, 181, 162], [0, 149, 124]], ["violet", [133, 84, 246], [62, 0, 205]], ["pink", [227, 71, 152], [211, 0, 109]], ["red", [231, 66, 65], [207, 1, 0]], ["orange", [244, 115, 39], [216, 63, 0]], ["cyan", [27, 180, 206], [0, 147, 173]], ["lime", [136, 200, 28], [106, 164, 0]], ["green", [54, 193, 92], [0, 159, 19]]];

const GEM_NAMES = { blue: "Azul", teal: "Turquesa", violet: "Violeta", pink: "Rosa", red: "Rojo", orange: "Naranja", cyan: "Cian", lime: "Lima", green: "Verde" };
const hexToRgb = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
// A gem name or a hex: the two stops of its radial gradient.
const colorStops = (color) => {
  const gem = GEMS.find(([name]) => name === color);
  if (gem) return [gem[1], gem[2]];
  const rgb = /^#[0-9a-f]{6}$/i.test(color ?? "") ? hexToRgb(color) : GEMS[8][1];
  return [rgb, rgb.map((value) => Math.round(value * 0.72))];
};
// One avatar at any size. options: outline (points to draw instead of the shape, for morphs), blink, lookX/lookY
// (eyes toward the pointer, in face units), squeeze (eyes closing during a face change), stops (colour override).
const drawAgentAvatar = (ctx, size, avatar, options = {}) => {
  const scale = size / AVATAR_SIZE;
  const [light, deep] = options.stops ?? colorStops(avatar.color);
  ctx.save();
  ctx.scale(scale, scale);
  const path = options.outline ? smoothPath(options.outline) : smoothPath(outlineOf(avatar.shape));
  const gradient = ctx.createRadialGradient(AVATAR_SIZE * 0.42, AVATAR_SIZE * 0.34, AVATAR_SIZE * 0.05, AVATAR_SIZE / 2, AVATAR_SIZE / 2, AVATAR_SIZE * 0.62);
  gradient.addColorStop(0, `rgb(${light.join(",")})`);
  gradient.addColorStop(1, `rgb(${deep.join(",")})`);
  ctx.save();
  if (size >= 48) { ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = AVATAR_SIZE * 0.06; ctx.shadowOffsetY = AVATAR_SIZE * 0.03; }
  ctx.fillStyle = gradient;
  ctx.fill(path);
  ctx.restore();
  ctx.save();
  ctx.clip(path);
  const gloss = ctx.createLinearGradient(0, 0, 0, AVATAR_SIZE * 0.5);
  gloss.addColorStop(0, "rgba(255,255,255,.42)");
  gloss.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.ellipse(AVATAR_SIZE / 2 + (options.lookX ?? 0) * 1.5, AVATAR_SIZE * 0.16, AVATAR_SIZE * 0.36, AVATAR_SIZE * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const rim = ctx.createLinearGradient(0, AVATAR_SIZE * 0.6, 0, AVATAR_SIZE);
  rim.addColorStop(0, "rgba(255,255,255,0)");
  rim.addColorStop(1, "rgba(255,255,255,.28)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, AVATAR_SIZE * 0.6, AVATAR_SIZE, AVATAR_SIZE * 0.4);
  ctx.restore();
  const face = FACES[options.face ?? avatar.emotion] ? options.face ?? avatar.emotion : "neutral";
  drawFace(ctx, face, AVATAR_SIZE, options.blink ?? 1, (options.lookX ?? 0) * 2, AVATAR_SIZE * 0.04 + (options.lookY ?? 0) * 2, 0.62, options.squeeze ?? 1);
  ctx.restore();
};
// Paints every <canvas data-agent-avatar='{"shape":…,"emotion":…,"color":…}'> inside root (once, static).
const paintAgentAvatars = (root = document) => {
  for (const canvas of root.querySelectorAll("canvas[data-agent-avatar]")) {
    if (canvas.dataset.painted === canvas.dataset.agentAvatar) continue;
    canvas.dataset.painted = canvas.dataset.agentAvatar;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    try { drawAgentAvatar(ctx, canvas.width, JSON.parse(canvas.dataset.agentAvatar)); } catch {}
  }
};

export { AVATAR_SIZE, EMOTIONS, LABELS as EMOTION_LABELS, SHAPES, SHAPE_LABELS, GEMS, GEM_NAMES, colorStops, drawAgentAvatar, drawFace, outlineOf, paintAgentAvatars, smoothPath };
