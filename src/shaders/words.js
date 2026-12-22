// Shader das palavras. Uma instância = uma frase inteira.
export const wordVertex = /* glsl */ `
precision highp float;
precision highp sampler2D;

in vec3 position;          // x: -0.5..0.5 ao longo da frase, y: -0.5..0.5 na altura
in vec4 iPlace;            // x, s (posição plana na lâmina), rotação, tamanho da letra
in vec4 iUv;               // recorte no atlas
in vec4 iMeta;             // parte, comprimento, instante de chegada, aleatório
in vec4 iTint;             // cor do idioma, brilho próprio
in vec4 iScatter;          // posição inicial no espaço, escala

uniform mat4 modelViewMatrix, projectionMatrix, modelMatrix;
uniform sampler2D uParts;
uniform float uTime, uIdle, uCell, uBloomStart, uBloomEnd, uAmbient, uExplore, uFocus, uNear;

out vec2 vUv;
out vec4 vUvRect;
out vec3 vNormal, vView;
out vec4 vInfo;   // v ao longo da lâmina, calor (neon), brilho, opacidade
out vec4 vTint;
flat out int vRegion;
out vec4 vPart;   // glow da parte, borda (ou 2 = mensagem especial), tom da pétala, em exploração

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec4 P(int part, int i) { return texelFetch(uParts, ivec2(i, part), 0); }
vec2 stemOff(float y) { return vec2(0.2 * sin(0.62 * y), 0.1 * sin(0.95 * y)); }

mat3 euler(vec3 a) {
  vec3 c = cos(a), s = sin(a);
  return mat3(c.y*c.z, c.y*s.z, -s.y,
              s.x*s.y*c.z - c.x*s.z, s.x*s.y*s.z + c.x*c.z, s.x*c.y,
              c.x*s.y*c.z + s.x*s.z, c.x*s.y*s.z - s.x*c.z, c.x*c.y);
}

// (x, s) planos -> ponto 3D sobre a pétala / folha
vec3 blade(vec2 q, vec4 a, vec4 b, vec4 c, vec4 d, vec4 e, vec4 f, float o, float e_sel) {
  float p0 = mix(c.x, d.x, o), p1 = mix(c.y, d.y, o);
  float k = (p1 - p0) / b.x;
  if (abs(k) < 1e-3) k = 1e-3;
  float s = q.y, x = q.x, ph = p0 + k * s;
  float r = (cos(p0) - cos(ph)) / k + a.z + c.w * (1.0 - o);
  float h = (sin(ph) - sin(p0)) / k;
  float cup = max(1e-3, mix(c.z > 0.5 ? 1.0 / max(r, 0.07) : d.z, d.z, o));
  float v = s / b.x, v2 = v * v;
  float lat = sin(x * cup) / cup;
  float inw = (1.0 - cos(x * cup)) / cup;
  inw += e.w * abs(x) + b.z * o * v2 * sin(x / b.y * 5.0 + b.w + v * 3.0) - d.w * b.x * (v2 * v2 * v2 + 0.8 * v * pow(x / b.y, 4.0)) * (0.12 + 0.88 * o);
  // respiração suave
  inw += 0.012 * (1.0 - e_sel) * v2 * o * sin(uIdle * 0.9 + a.y * 3.0 + v * 2.0);
  r -= cos(ph) * inw;
  h += sin(ph) * inw;
  float ct = cos(a.y), st = sin(a.y);
  return vec3(ct * r - st * lat + f.x, h + a.w, st * r + ct * lat + f.y);
}
vec3 stem(vec2 q, vec4 b) {
  float y = -q.y;
  float rad = b.y * (1.0 + 0.9 * exp(q.y * -7.0) + 0.25 * smoothstep(b.x * 0.8, b.x, q.y));
  float a = q.x / b.y;
  vec2 o = stemOff(y);
  return vec3(cos(a) * rad + o.x, y, sin(a) * rad + o.y);
}

void main() {
  int part = int(iMeta.x);
  float rnd = iMeta.w, em = iPlace.w;
  vec2 corner = position.xy * vec2(iMeta.y, em * uCell);
  float cr = cos(iPlace.z), sr = sin(iPlace.z);
  vec2 q = iPlace.xy + vec2(cr * corner.x - sr * corner.y, sr * corner.x + cr * corner.y);

  // ── estado inicial: palavra solta no espaço
  float r2 = hash(rnd + 1.7), r3 = hash(rnd + 9.1);
  float dur = 1.35 + 0.55 * r2;
  float e = part < 0 ? 0.0 : clamp((uTime - iMeta.z) / dur, 0.0, 1.0);
  float near = e * e * (3.0 - 2.0 * e);
  vec3 ang = vec3((r2 - 0.5) * 0.9, (r3 - 0.5) * 1.5, (hash(rnd + 4.3) - 0.5) * 0.7) * (1.0 - smoothstep(0.0, 0.45, e));
  vec3 sp = iScatter.xyz;
  float drift = part < 0 ? uIdle : min(uTime, iMeta.z);
  sp.x += (r3 - 0.5) * 0.34 * drift;
  sp.y += sin(drift * 0.5 + rnd * 40.0) * 0.07;
  float rush = e * (1.0 - e) * 4.0;
  vec3 loose = sp + euler(ang) * vec3(corner * iScatter.w * vec2(1.0 + rush * 1.3, 1.0 - rush * 0.25), 0.0);

  vec3 pos = loose, nrm = vec3(0.0, 0.0, 1.0);
  float v = 0.5;
  vRegion = 0;
  vPart = vec4(0.0);
  float sel = 0.0;
  if (part >= 0) {
    vec4 a = P(part, 0), b = P(part, 1), c = P(part, 2), d = P(part, 3), g = P(part, 4), f = P(part, 5);
    sel = P(part, 6).x;
    vec3 home, hx, hy;
    const float D = 0.012;
    if (a.x > 0.5) {
      home = stem(q, b); hx = stem(q + vec2(D, 0.0), b); hy = stem(q + vec2(0.0, D), b);
    } else {
      float span = uBloomEnd - uBloomStart;
      float o = f.z > 0.5
        ? smoothstep(4.6, 9.5, uTime)
        : clamp((uTime - uBloomStart - g.x * span * 0.5) / (span * 0.62), 0.0, 1.0);
      o = o * o * (3.0 - 2.0 * o);
      home = blade(q, a, b, c, d, g, f, o, sel);
      hx = blade(q + vec2(D, 0.0), a, b, c, d, g, f, o, sel);
      hy = blade(q + vec2(0.0, D), a, b, c, d, g, f, o, sel);
    }
    nrm = normalize(cross(hx - home, hy - home));
    v = clamp(iPlace.y / b.x, 0.0, 1.0);
    // y e z alinham primeiro; x chega por último: riscos horizontais como no vídeo
    float ey = smoothstep(0.0, 0.62, e), ex = 1.0 - pow(1.0 - smoothstep(0.08, 1.0, e), 1.6);
    pos = vec3(mix(loose.x, home.x, ex), mix(loose.y, home.y, ey), mix(loose.z, home.z, mix(ey, ex, 0.5)));
    vRegion = int(g.z + 0.5);
    vPart = vec4(g.y, step(0.9, iTint.a) + step(1.5, iTint.a), f.w, sel);
  } else vRegion = 4 + int(rnd * 2.99);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  // a pétala em leitura fica sempre à frente das vizinhas que a cruzam
  gl_Position.z = mix(gl_Position.z, gl_Position.w, 0.9 * uExplore * (1.0 - sel));
  vView = mv.xyz;
  vNormal = mat3(modelViewMatrix) * nrm;
  vUv = vec2(position.x + 0.5, 0.5 - position.y);
  vUvRect = iUv;

  float appear = smoothstep(0.0, 0.9, uTime - rnd * 2.1);
  float heat = 1.0 - smoothstep(iMeta.z + dur * 0.8, iMeta.z + dur + 2.2, uTime);
  // no começo só uma parte das palavras está acesa; as outras surgem ao partir
  float early = step(r3, 0.3);
  appear *= max(early, smoothstep(iMeta.z - 0.5, iMeta.z + 0.25, uTime));
  float alpha = appear * mix(0.35 + 0.65 * r2, 1.0, near);
  if (part < 0) alpha = smoothstep(0.0, 1.5, uTime - rnd * 4.0) * uAmbient * (0.35 + 0.65 * r2);
  // some antes de encostar na câmera
  alpha *= mix(smoothstep(mix(0.25, 0.05, uNear), mix(0.9, 0.12, uNear), -mv.z), 1.0, sel);
  // na exploração, o que ficaria entre a câmera e a pétala se dissolve
  alpha *= mix(1.0, smoothstep(uFocus + 0.04, uFocus + 0.4, -mv.z), uExplore * (1.0 - sel));
  if (part < 0) alpha *= smoothstep(1.2, 2.6, -mv.z);
  vInfo = vec4(v, part < 0 ? 0.25 : heat, min(iTint.a, 1.0), alpha);
  vTint = vec4(iTint.rgb, near);
  if (alpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`

export const wordFragment = /* glsl */ `
precision highp float;

uniform sampler2D uAtlas;
uniform vec2 uAtlasSize;
uniform vec3 uPetal, uStem, uLeaf;
uniform float uGlow, uFocus, uDof, uPx, uExplore, uNear;

in vec2 vUv;
in vec4 vUvRect;
in vec3 vNormal, vView;
in vec4 vInfo;
in vec4 vTint;
flat in int vRegion;
in vec4 vPart;
out vec4 outColor;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  // vista por trás, a frase é espelhada para continuar legível
  float u = gl_FrontFacing ? vUv.x : 1.0 - vUv.x;
  vec2 uv = vUvRect.xy + vec2(u, vUv.y) * vUvRect.zw;
  vec2 dx = dFdx(vUv) * vUvRect.zw * uAtlasSize, dy = dFdy(vUv) * vUvRect.zw * uAtlasSize;
  float lod = 0.5 * log2(max(dot(dx, dx), dot(dy, dy)) + 1e-8);

  // desfoque por profundidade: fora de foco lê um nível mais borrado da textura
  float dist = -vView.z;
  float coc = uDof * abs(dist - uFocus) / max(dist, 0.2) * uPx * (1.0 - vPart.w);
  float blur = log2(1.0 + coc) ;
  float L = max(0.0, max(lod - 0.55, min(blur + min(lod, 0.0), 4.5)));
  float a = textureLod(uAtlas, uv, L).r;
  // de perto: contorno nítido; de longe: preserva o "peso" do texto
  float mag = clamp(-lod, 0.0, 3.0);
  float sharp = blur > 0.7 ? 1.0 : 1.0 + mag * 1.3;
  a = clamp((a - 0.5) * sharp + 0.5, 0.0, 1.0);
  a *= 1.0 + 0.42 * clamp(L, 0.0, 4.0);
  a = min(a, 1.0) * vInfo.w;
  a += (ign(gl_FragCoord.xy) - 0.5) * 0.24 * step(0.02, a) * smoothstep(-0.6, 0.4, max(lod, blur - 0.5));
  // véu escuro entre as letras: a pétala da frente esconde parte das de trás,
  // e cada camada se lê como uma superfície. De perto, o véu some.
  float veil = (vRegion == 0 || vRegion == 3) ? 0.72 * step(0.999, vTint.a) * smoothstep(-0.9, 0.9, lod) * (1.0 - vPart.w) * (1.0 - uNear) : 0.0;
  float special = step(1.5, vPart.y), edge = min(vPart.y, 1.0) * (1.0 - special);
  float ink = a;
  a = max(a, veil);
  if (a < 0.1) discard;

  vec3 N = normalize(vNormal), V = normalize(-vView);
  if (dot(N, V) < 0.0) N = -N;
  float v = vInfo.x, heat = vInfo.y, br = vInfo.z;
  float key = max(0.0, dot(N, normalize(vec3(0.35, 0.8, 0.55))));
  key += 0.28 * max(0.0, dot(N, normalize(vec3(-0.4, -0.7, 0.55))));
  float back = pow(max(0.0, 1.0 - dot(N, V)), 2.0);
  float light = 0.3 + 1.0 * key + 0.3 * back;

  // luz mais uniforme onde se está lendo
  float read = max(vPart.w, uNear);
  light = mix(light, 0.55 + 0.45 * light, read);
  br = mix(br, 0.42 + 0.58 * br, read);

  vec3 col; vec3 neon;
  if (vRegion == 1 || vRegion == 2) {
    vec3 base = vRegion == 1 ? uStem : uLeaf;
    col = mix(base * 0.42, base, br);
    col = mix(col, mix(base, vec3(0.86, 1.0, 0.9), 0.55), edge * 0.8);
    col *= light * 0.95;
    // declaração na folha: verde-claro luminoso
    col = mix(col, mix(uLeaf, vec3(0.8, 1.0, 0.86), 0.42) * (0.72 + 0.32 * light), special);
    neon = mix(uStem, vec3(0.1, 1.0, 0.5), 0.55) * 1.7;
  } else if (vRegion >= 4) {
    vec3 c = vRegion == 4 ? uPetal * 1.1 : vRegion == 5 ? uLeaf : vec3(0.8, 0.74, 0.77);
    col = c * (0.35 + 0.65 * br); neon = c;
  } else {
    vec3 deep = uPetal * vec3(0.3, 0.13, 0.32);
    // o tom magenta e empoeirado do vídeo só entra quando a cor escolhida é um rosa
    float pink = smoothstep(0.1, 0.2, uPetal.b / max(uPetal.r, 1e-3)) * step(uPetal.b, uPetal.r) * step(uPetal.g, uPetal.b);
    vec3 pale = mix(uPetal, vec3(1.0), mix(0.13, 0.36, pink));
    // cada pétala tem seu tom: da rosa profunda à rosa empoeirada
    vec3 tone = mix(uPetal * vec3(0.72, 0.42, 0.72), mix(uPetal, vec3(0.72), mix(0.07, 0.22, pink)), vPart.z);
    col = mix(deep, tone, smoothstep(0.05, 0.7, v));
    col = mix(col, pale, smoothstep(0.62, 1.0, v) * 0.55);
    col = mix(col, mix(pale, vTint.rgb, pink), 0.18);
    col *= 0.5 + 0.85 * br;
    col = mix(col, mix(uPetal, vec3(1.0), mix(0.25, 0.42, pink)), edge * 0.4);
    col *= light;
    // mensagem especial: a mesma tinta da pétala, só mais clara e luminosa
    vec3 msg = mix(uPetal, vec3(1.0, 0.94, 0.97), 0.52) * (0.8 + 0.3 * light);
    col = mix(col, msg * mix(1.0, 1.08, vPart.w), special);
    // miolo: rosa mais intenso, como luz saindo de dentro
    col += uPetal * vec3(1.25, 0.75, 1.1) * vPart.x * (0.55 + 0.6 * br) * uGlow;
    neon = mix(uPetal * 1.35 + 0.07, vec3(1.0, 0.16, 0.95), 0.6 * pink) * 1.35;
  }
  // neon da chegada, que esfria quando a palavra pousa
  col = mix(col, neon * (0.45 + 0.6 * br) * (0.55 + 0.45 * uGlow), heat * (vRegion >= 4 ? 0.0 : 0.82));
  // profundidade: o que está longe escurece
  col *= mix(1.0, 0.42, smoothstep(uFocus * 1.05, uFocus * 1.9 + 1.0, dist));
  // o véu tem só um resto da cor da pétala
  if (veil > 0.0) col *= mix(mix(0.03, 1.0, smoothstep(0.05, 0.5, ink)), 0.6, smoothstep(1.2, 3.2, blur));
  float soft = smoothstep(1.0, 3.4, blur);
  col *= 1.0 - (vRegion == 2 ? 0.86 : 0.62) * soft * step(0.2, uDof); // fora de foco recua para o escuro
  col *= 1.0 - 0.86 * uExplore * (1.0 - vPart.w); // o resto da rosa recua para a sombra
  outColor = vec4(col, a);
}
`
