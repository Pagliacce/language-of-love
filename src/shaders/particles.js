export const dustVertex = /* glsl */ `
attribute vec4 aData; // tamanho, fase, tipo (0 poeira, 1 miolo, 2 caule), brilho
uniform float uTime, uIdle, uScale, uCount, uGlow;
attribute float aIndex;
varying float vA; varying float vKind; varying float vSoft;
void main() {
  vec3 p = position;
  float ph = aData.y;
  if (aData.z < 0.5) {
    p += vec3(sin(uIdle * 0.13 + ph), sin(uIdle * 0.17 + ph * 2.0), cos(uIdle * 0.11 + ph)) * 0.35;
  } else if (aData.z < 1.5) {
    float up = fract(uIdle * 0.045 * (0.6 + aData.w) + ph);
    p = vec3(p.x * (1.0 + up * 1.4), p.y + up * 1.5, p.z * (1.0 + up * 1.4));
  } else p += vec3(sin(uIdle * 0.5 + ph), 0.0, cos(uIdle * 0.4 + ph)) * 0.03;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float d = -mv.z;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aData.x * uScale / max(d, 0.3), 1.3, 26.0);
  float tw = 0.55 + 0.45 * sin(uIdle * (0.6 + aData.w) + ph * 9.0);
  vA = tw * (0.25 + 0.75 * aData.w) * smoothstep(0.2, 1.2, d);
  vSoft = smoothstep(4.0, 16.0, gl_PointSize);
  if (aData.z > 0.5 && aData.z < 1.5) {
    float up = fract(uIdle * 0.045 * (0.6 + aData.w) + ph);
    vA *= smoothstep(9.0, 13.0, uTime) * sin(up * 3.1416) * uGlow;
  } else if (aData.z > 1.5) vA *= smoothstep(4.0, 7.0, uTime);
  else vA *= smoothstep(0.0, 2.0, uTime);
  if (aIndex >= uCount) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vKind = aData.z;
}
`
export const dustFragment = /* glsl */ `
uniform vec3 uPetal, uStem;
varying float vA; varying float vKind; varying float vSoft;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = mix(smoothstep(1.0, 0.4, r), pow(max(0.0, 1.0 - r), 1.5) * 0.5, vSoft) * vA;
  vec3 c = vKind < 0.5 ? vec3(0.9, 0.8, 0.86) * 0.8 : vKind < 1.5 ? mix(uPetal, vec3(1.0, 0.7, 0.85), 0.4) * 1.6 : uStem * 1.4;
  gl_FragColor = vec4(c * a, 1.0);
}
`
