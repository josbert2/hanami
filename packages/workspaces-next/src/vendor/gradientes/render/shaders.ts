// @ts-nocheck
// Shaders propios. Todos dibujan un triángulo a pantalla completa.

export const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_res;
uniform float u_t;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = r * p * 2.03 + 17.1; a *= 0.5; }
  return v;
}
float dither(){ return (hash(gl_FragCoord.xy + fract(u_t)) - 0.5) / 255.0; }
`;

// Cielo con nubes: fbm con doble deformación de dominio, cuatro tonos ordenados por luminancia.
export const SKY = `${COMMON}
uniform vec3 u_c0, u_c1, u_c2, u_c3;
uniform float u_scale, u_warp, u_wind;
uniform vec2 u_dir;
void main(){
  vec2 st = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  st = mat2(u_dir.y, u_dir.x, -u_dir.x, u_dir.y) * st;
  float t = u_t;
  vec2 p = st * (1.2 + u_scale * 3.0);
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.05)), fbm(p + vec2(5.2, 1.3) - t * 0.04));
  vec2 r = vec2(fbm(p + 4.0 * q + vec2(1.7, 9.2) + u_wind * t), fbm(p + 4.0 * q + vec2(8.3, 2.8) - u_wind * t * 0.7));
  float f = fbm(p + u_warp * 4.0 * r);
  float y = st.y + 0.5;
  float h = y + (f - 0.5) * (0.5 + u_warp);
  vec3 col = mix(u_c0, u_c1, smoothstep(-0.15, 0.45, h));
  col = mix(col, u_c2, smoothstep(0.3, 0.85, h));
  float cloud = smoothstep(0.42, 0.82, f + 0.25 * (q.x - 0.5));
  col = mix(col, u_c3, cloud * (0.45 + 0.55 * smoothstep(0.0, 1.0, y)));
  gl_FragColor = vec4(col + dither(), 1.0);
}`;

// Aurora: dos cortinas con borde inferior nítido, rayos verticales de ruido y estrellas.
export const AURORA = `${COMMON}
uniform vec3 u_c0, u_c1, u_c2, u_c3;
uniform float u_freq, u_fold, u_drift, u_stars;
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float aspect = u_res.x / u_res.y;
  float x0 = (uv.x - 0.5) * aspect;
  float t = u_t * 0.35;
  vec3 col = mix(u_c1, u_c0, smoothstep(0.0, 0.85, uv.y));
  float lit = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float x = x0 * u_freq + fk * 2.3;
    float spine = 0.42 + fk * 0.13
      + 0.11 * sin(x * 1.3 + t * u_drift * 2.0 + fk)
      + 0.04 * sin(x * 3.1 - t * u_drift * 3.0)
      + 0.1 * (fbm(vec2(x * 0.6, t * 0.2 + fk * 3.0)) - 0.5);
    float d = uv.y - spine;
    float sigma = d < 0.0 ? 0.035 : 0.26;
    float beam = exp(-d * d / (sigma * sigma));
    float rays = fbm(vec2(x * 7.0 + d * 1.5, t * 0.6 + fk * 7.0));
    rays = mix(rays, smoothstep(0.35, 0.75, rays), u_fold);
    float a = beam * (0.3 + 0.95 * rays) * (0.9 - fk * 0.3);
    vec3 c = mix(u_c3, u_c2, smoothstep(0.0, 0.12, d));
    c = mix(c, u_c1 * 1.4, smoothstep(0.08, 0.4, d));
    col += c * a * 0.85;
    lit += a;
  }
  vec2 g = gl_FragCoord.xy / (u_res.y / 90.0);
  vec2 id = floor(g);
  float h = hash(id);
  if (h > 1.0 - u_stars * 0.07) {
    vec2 f = fract(g) - 0.5 - (vec2(hash(id + 1.3), hash(id + 2.7)) - 0.5) * 0.6;
    float s = smoothstep(0.14, 0.0, length(f)) * (0.55 + 0.45 * sin(u_t * 3.0 + h * 40.0));
    col += vec3(s) * (1.0 - clamp(lit * 1.5, 0.0, 1.0)) * smoothstep(0.15, 0.6, uv.y);
  }
  col = col / (1.0 + max(col - 1.0, 0.0));
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) + dither(), 1.0);
}`;

// Seda: campo de alturas con pliegues, normales por diferencias finitas, luz difusa envolvente y brillo especular.
export const SILK = `${COMMON}
uniform sampler2D u_pal;
uniform float u_angle, u_folds, u_depth, u_drape, u_zoom, u_sheen;
uniform vec3 u_light;
float amp(){ return u_depth * 0.35 / sqrt(u_folds) + 1e-4; }
float H(vec2 p){
  float ca = cos(u_angle), sa = sin(u_angle);
  vec2 q = vec2(p.x * ca + p.y * sa, -p.x * sa + p.y * ca) / u_zoom;
  float t = u_t * 0.12;
  q.x += (0.25 + u_drape * 0.35) * sin(1.8 * q.y + 0.7 * q.x + t) + 0.06 * sin(4.3 * q.y - 1.2 * q.x - t * 0.7);
  q.y += 0.2 * sin(1.6 * q.x + t * 0.8);
  float lane = q.x * u_folds;
  lane += 0.5 * sin(lane * 0.45 + q.y * 0.9 + t * 0.5);
  float h = pow(max(0.0, 0.5 + 0.5 * cos(lane)), 1.5);
  h *= 0.7 + 0.3 * sin(q.y * 2.1 + lane * 0.3 + t * 0.3);
  h += u_drape * 0.4 * sin(q.x * 1.7 + q.y * 1.1);
  return h * amp();
}
vec3 pal(float x){ return texture2D(u_pal, vec2(clamp(x, 0.0, 1.0) * 0.996 + 0.002, 0.5)).rgb; }
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  p.y = -p.y;
  float e = 0.002;
  float h = H(p);
  vec3 N = normalize(vec3(
    -(H(p + vec2(e, 0.0)) - H(p - vec2(e, 0.0))) / (2.0 * e),
    -(H(p + vec2(0.0, e)) - H(p - vec2(0.0, e))) / (2.0 * e),
    1.0));
  vec3 L = u_light;
  float shadow = 1.0;
  for (int i = 1; i <= 6; i++) {
    float d = float(i) * 0.03;
    shadow = min(shadow, clamp(0.65 + (h + L.z * d - H(p + L.xy * d)) / (d * 0.5), 0.0, 1.0));
  }
  float ao = mix(0.55, 1.0, clamp(h / amp(), 0.0, 1.0));
  float wrap = clamp((dot(N, L) + 0.4) / 1.4, 0.0, 1.0);
  wrap = wrap * wrap * (3.0 - 2.0 * wrap);
  float tone = (0.1 + 0.9 * wrap * shadow) * ao;
  vec3 col = pal(pow(max(tone, 0.0), 1.1) * 0.82);
  float spec = pow(max(dot(N, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), mix(8.0, 40.0, u_sheen)) * shadow;
  float rz = max(0.0, 1.0 - N.z);
  float rim = 0.2 * rz * rz;
  col = mix(col, mix(pal(1.0), vec3(1.0), 0.45), clamp(spec * (0.4 + u_sheen * 1.4) + rim, 0.0, 1.0));
  gl_FragColor = vec4(col + dither(), 1.0);
}`;

// Acuarela: manchas de pigmento que absorben luz sobre papel (Beer-Lambert),
// con bordes más oscuros donde se seca el agua, floraciones y granulado.
export const WATERCOLOR = `${COMMON}
uniform vec4 u_shape[8];   // centro xy, radios zw
uniform vec4 u_pigment[8]; // absorción rgb, fuerza
uniform float u_rot[8];
uniform float u_layers, u_seed, u_wet, u_edges, u_blooms, u_grain, u_warmth, u_spread;
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  uv.y = 1.0 - uv.y;
  float aspect = u_res.x / u_res.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) / max(1.0, aspect);
  vec2 off = vec2(u_seed * 0.137, u_seed * 0.071);
  float t = u_t * 0.05;
  vec2 warp = vec2(fbm(p * 3.0 + off + t), fbm(p * 3.0 + off + 7.3 - t)) - 0.5;
  warp += (vec2(fbm(p * 11.0 + off * 2.0), fbm(p * 11.0 + off * 2.0 + 3.1)) - 0.5) * 0.35;
  warp *= 0.25 + u_spread;
  float paper = noise(gl_FragCoord.xy * 0.45) * 0.6 + noise(gl_FragCoord.xy * 0.12) * 0.4;
  float feather = 0.03 + u_wet * 0.3;
  vec3 absorb = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    if (float(i) >= u_layers) break;
    float c = cos(u_rot[i]), s = sin(u_rot[i]);
    vec2 d = p + warp * 0.5 - u_shape[i].xy;
    d = vec2(d.x * c - d.y * s, d.x * s + d.y * c) / u_shape[i].zw;
    float r = length(d) + (fbm(d * 2.5 + off + float(i) * 4.1) - 0.5) * 0.45;
    float mask = 1.0 - smoothstep(1.0 - feather, 1.0 + feather, r);
    float e = (r - 0.98 + feather * 0.3) / (0.03 + feather * 0.15);
    float edge = exp(-e * e) * u_edges * (1.0 - u_wet * 0.5);
    float bloomN = fbm(d * 4.0 + off * 3.0 + float(i));
    float bloom = smoothstep(0.55, 0.7, bloomN) * u_blooms;
    float uneven = 0.6 + fbm(d * 1.7 + float(i) * 2.3) * 0.8;
    float gran = 1.0 + (paper - 0.5) * u_grain * 1.2;
    float density = (mask * uneven * (1.0 - bloom * 0.7) + edge * mask + bloom * 0.15 * mask) * gran;
    absorb += u_pigment[i].rgb * density * u_pigment[i].a;
  }
  vec3 paperColor = mix(vec3(0.995, 0.993, 0.988), vec3(0.99, 0.95, 0.87), u_warmth);
  vec3 col = paperColor * exp(-absorb);
  col *= 1.0 + (paper - 0.5) * 0.06;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) + dither(), 1.0);
}`;
