export const quadVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`
export const downFragment = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
vec3 pick(vec2 o) {
  vec3 c = texture2D(tMap, vUv + o * uTexel).rgb;
  float l = max(c.r, max(c.g, c.b));
  return min(c, vec3(6.0)) * (uThreshold > 0.0 ? smoothstep(uThreshold, uThreshold + 0.75, l) : 1.0);
}
void main() {
  vec3 s = pick(vec2(0.0)) * 4.0 + pick(vec2(-1.0)) + pick(vec2(1.0)) + pick(vec2(1.0, -1.0)) + pick(vec2(-1.0, 1.0));
  gl_FragColor = vec4(s / 8.0, 1.0);
}
`
export const upFragment = /* glsl */ `
uniform sampler2D tMap, tAdd; uniform vec2 uTexel; uniform float uMix; varying vec2 vUv;
void main() {
  vec2 h = uTexel;
  vec3 s = texture2D(tMap, vUv + vec2(-h.x * 2.0, 0.0)).rgb + texture2D(tMap, vUv + vec2(h.x * 2.0, 0.0)).rgb
         + texture2D(tMap, vUv + vec2(0.0, h.y * 2.0)).rgb + texture2D(tMap, vUv + vec2(0.0, -h.y * 2.0)).rgb
         + 2.0 * (texture2D(tMap, vUv + vec2(-h.x, h.y)).rgb + texture2D(tMap, vUv + h).rgb
         + texture2D(tMap, vUv + vec2(h.x, -h.y)).rgb + texture2D(tMap, vUv - h).rgb);
  gl_FragColor = vec4(s / 12.0 * uMix + texture2D(tAdd, vUv).rgb, 1.0);
}
`
export const finalFragment = /* glsl */ `
uniform sampler2D tScene, tBloom; uniform float uBloom, uGlitch, uTime, uAspect; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = vUv;
  // interferência de holograma, só enquanto as palavras chegam
  float band = floor(uv.y * 90.0);
  float g = uGlitch * step(0.93, hash(vec2(band, floor(uTime * 14.0))));
  uv.x += (hash(vec2(band, floor(uTime * 14.0) + 3.0)) - 0.5) * 0.035 * g;
  float ca = 0.0006 + 0.0022 * uGlitch;
  vec3 c = vec3(texture2D(tScene, uv + vec2(ca, 0.0)).r, texture2D(tScene, uv).g, texture2D(tScene, uv - vec2(ca, 0.0)).b);
  c += texture2D(tBloom, uv).rgb * uBloom;
  c *= 1.0 - 0.05 * uGlitch * sin(vUv.y * 900.0);
  vec2 q = (vUv - 0.5) * vec2(min(uAspect, 1.0), 1.0);
  c *= 1.0 - smoothstep(0.32, 0.8, length(q)) * 0.55;
  c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.22) * 1.12; // segura os brilhos sem perder a cor
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.012 * smoothstep(0.0, 0.05, max(c.r, c.g));
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}
`
