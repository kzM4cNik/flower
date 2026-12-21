(() => {
'use strict';

/* ---------- Сцена по секундам ---------- */
const STEM = 1.6, LEAF = 3.3, BUD = 4.7, BLOOM = 8.2, NOTE = 12, END = 15;

const canvas = document.getElementById('c');
const again = document.getElementById('again');
const note = document.getElementById('note');
// Надпись: каждая буква сначала появляется как 0 или 1
let count = 0;
for (const line of note.children) line.replaceChildren(...[...line.textContent].map(ch => {
  const el = document.createElement('i');
  el.textContent = ch; el.style.setProperty('--n', count++);
  if (ch !== ' ') el.dataset.b = Math.random() < .5 ? 0 : 1;
  return el;
}));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);
const frozen = query.has('t') ? parseFloat(query.get('t')) || 0 : null; // ?t=9 — стоп-кадр для проверки

/* ---------- Шейдеры ---------- */
const VERT = `
precision highp float;
attribute vec4 aA;            // u, v, вид, зерно
attribute vec4 aB;            // азимут, слой 0..1, длина, ширина
attribute vec4 aC;            // точка на стебле, случ., случ., время рождения
uniform float uT, uLive, uPx, uAsp, uMode, uMotion, uFade;
uniform vec2 uHalf, uTurn;    // половина видимого мира; поворот сцены
uniform float uShift, uBase;
uniform vec3 uPtr;
uniform vec4 uRip[3];
varying vec4 vCol;
varying float vBit;

const float PI = 3.14159265;
float kind;
vec3 H, X, Y, Z;              // головка цветка и её оси

float hash(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
float ease(float x){ x = clamp(x, 0., 1.); return x*x*x*(x*(x*6. - 15.) + 10.); }

vec3 stemAt(float s){
  vec3 a = vec3(.42, uBase, -.25), b = vec3(-.32, uBase*.55, -.1), c = H - Y*1.05;
  float q = 1. - s;
  return q*q*q*a + 3.*q*q*s*b + 3.*q*s*s*c + s*s*s*H;
}

void head(){
  float w = uLive, open = ease((uT - ${(BLOOM - .3).toFixed(2)}) / 5.5);
  H = vec3(sin(w*.62)*.05 + sin(w*1.13 + 1.)*.018, sin(w*.8)*.012, sin(w*.47)*.03);
  float tilt = mix(.12, .86, open) + sin(w*.55)*.025, side = -.1 + sin(w*.62)*.035;
  Y = normalize(vec3(sin(side), cos(tilt), sin(tilt)));
  X = normalize(cross(Y, vec3(0., 0., 1.)));
  Z = cross(X, Y);
}

float leafAt(){ return aC.x - clamp((uBase + 4.6)*.17, .06, .18); }  // на широком экране листья ниже
float petalOpen(){ return ease((uT - ${BLOOM.toFixed(2)} - (1. - aB.y)*2.5) / 3.7); }

// Лепесток, чашелистик и лист: изогнутая полоска, свёрнутая вокруг оси
vec3 sheet(float u, float v){
  float t = aB.y, L = aB.z, W = aB.w, phi = aB.x;
  float a, b, curl, r0, k, w, lift = 0., roll = 0., o;
  vec3 O = H, ax = X, ay = Y, az = Z;
  if (kind < .5) {                              // лепесток
    o = petalOpen();
    a = mix(mix(.75, 1.12, t), mix(.42, 1.2, pow(t, .8)), o);
    b = mix(mix(-.75, -1.02, t), mix(.0, 1.42, t), o);
    curl = mix(0., mix(.25, .75, t), o);
    a += (hash(phi)*.24 - .12)*o; b += (hash(phi + 3.)*.4 - .2)*o;
    r0 = mix(.015, .05, t);
    w = W*pow(v, .62)*sqrt(max(0., 1. - pow(v, 5.)));
    k = mix(3.6, mix(2.1, .75, t), o);
    lift = (sin(u*4.2 + phi*5.)*.035 + sin(u*7.5 - phi*3.)*.016)*v*v*o*(.4 + t);
    b += sin(uLive*1.15 + phi*2.)*.035*o;
    L *= mix(.92, 1., o);
  } else if (kind < 1.5) {                      // чашелистик
    o = ease((uT - ${(BLOOM - .5).toFixed(2)}) / 3.);
    a = mix(1.25, 1.75, o); b = mix(-.8, 2.5, o); curl = 0.; r0 = .03;
    w = W*pow(v, .35)*pow(max(0., 1. - v), .75); k = 3.;
  } else {                                      // лист
    o = ease((uT - ${(LEAF + 1.2).toFixed(2)} - t*.7) / 3.4);
    O = stemAt(leafAt()); ax = vec3(1.,0.,0.); ay = vec3(0.,1.,0.); az = vec3(0.,0.,1.);
    a = mix(.1, .50, o) + sin(uLive*.9 + phi*3.)*.03;
    b = mix(.0, 1.75, o) + sin(uLive*.9 + phi*3. - .8)*.07; curl = 0.; r0 = .02;
    w = W*pow(max(0., sin(PI*pow(clamp(v, 0., 1.), .72))), 1.15)*(1. + .05*sin(v*46.));
    w = max(w, .012); k = mix(7., .5, o);
    roll = .95*o*sign(cos(phi)); lift = abs(u)*w*.25 + sin(v*15. + u*1.5)*.018*abs(u);
  }
  float r = r0, y = 0., th = a, h = v/7.;
  for (int i = 0; i < 7; i++) {
    float x = (float(i) + .5)*h;
    th = a + (b - a)*x + curl*smoothstep(.62, 1., x);
    r += sin(th)*h*L; y += cos(th)*h*L;
  }
  float g = clamp(u*w*k, -2.4, 2.4);
  float sx = sin(g)/k, dn = (1. - cos(g))/k + lift;
  dn -= sx*sin(roll); sx *= cos(roll);
  r += -cos(th)*dn; y += sin(th)*dn;
  float c = cos(phi), s = sin(phi);
  return O + ax*(c*r - s*sx) + az*(s*r + c*sx) + ay*y;
}

vec3 turn(vec3 n){
  float c = cos(uTurn.x), s = sin(uTurn.x);
  n.xz = vec2(c*n.x + s*n.z, c*n.z - s*n.x);
  c = cos(uTurn.y); s = sin(uTurn.y);
  return vec3(n.x, c*n.y - s*n.z, s*n.y + c*n.z);
}
vec4 project(vec3 p){
  p = turn(p);
  const float F = 3.1;
  float D = F*uHalf.y, z = D - p.z;
  return vec4(p.x*F/uAsp, p.y*F + uShift*z, ((z - D)/5.)*z, z);
}

void main(){
  float u = aA.x, v = aA.y, seed = aA.w;
  kind = aA.z;
  head();
  vCol = vec4(0.); vBit = 0.;
  gl_PointSize = 1.;

  /* --- невидимая поверхность: закрывает то, что позади --- */
  if (uMode > .5) {
    vec3 q;
    if (kind > 2.5) {
      float s = min(v, clamp((uT - aC.w - 1.3)/2.2, 0., 1.));
      vec3 T = normalize(stemAt(s + .01) - stemAt(s - .01));
      vec3 N = normalize(cross(T, vec3(0.,0.,1.))), B = cross(N, T);
      q = stemAt(s) + (N*cos(u) + B*sin(u))*.036;
    } else {
      float front = clamp((uT - aC.w - 1.45)/1.6, 0., 1.);
      q = sheet(u*.97, min(v, front)*.985);
    }
    gl_Position = project(q);
    return;
  }

  vec3 col = vec3(0.), p; float alpha = 1., size = 1., glow = 0.;
  vec4 clip; float bias = .05;
  vec3 cool = mix(vec3(.18,.62,.78), vec3(.45,.95,.92), hash(seed + 5.));

  if (kind > 5.5) {
    /* --- дождь из кода, сразу в координатах экрана --- */
    float id = aB.x, sp = mix(.16, .42, hash(id))*uMotion;
    float f = fract(v*.5*mix(.7, 1.15, hash(id + 2.)) + uLive*sp + hash(id + 7.));
    float trail = pow(f, 5.)*.75 + smoothstep(.982, .992, f)*.9*(1. - smoothstep(.996, 1., f));
    float reveal = smoothstep(0., .5, uT*mix(1.4, 2.6, hash(id + 4.)) - (1. - v) - hash(id + 9.)*.7);
    float busy = smoothstep(.1, .8, uT)*mix(1.25, .3, smoothstep(${LEAF.toFixed(1)}, ${(BLOOM + 3).toFixed(1)}, uT));
    vec2 away = vec2(u*uAsp, v - uShift)/.62;
    float quiet = mix(1., smoothstep(.35, 1.25, length(away)), smoothstep(${BUD.toFixed(1)}, ${(BLOOM + 2).toFixed(1)}, uT));
    alpha = (trail + .025)*reveal*busy*quiet;
    col = mix(vec3(.10,.42,.62), vec3(.75,1.,.98), smoothstep(.9, 1., f));
    clip = vec4(u, v, .99, 1.);
    size = .092/uHalf.y;
  } else if (kind > 4.5) {
    /* --- искры-цифры, что разлетаются из раскрытого цветка --- */
    float life = mix(6., 12., aC.y), tt = uT - ${(BLOOM + 1.2).toFixed(2)} - seed*life*.9;
    float n = floor(tt/life), f = fract(tt/life);
    float r1 = hash(seed*17. + n), r2 = hash(seed*31. + n*3.);
    float ang = r1*2.*PI, far = 1. - pow(1. - f, 2.5);
    p = H + X*cos(ang)*(.25 + r2*1.5*far) + Z*sin(ang)*(.25 + r2*1.1*far) + Y*(.25 + far*.55);
    p += vec3(sin(f*7. + r2*9.)*.13, f*f*1.5 + f*.2, 0.);
    alpha = step(0., tt)*smoothstep(0., .08, f)*(1. - smoothstep(.55, 1., f))*(.5 + .5*sin(uLive*2.5 + seed*40.))*uMotion;
    col = mix(vec3(1.,.72,.42), vec3(1.,.5,.72), r2);
    clip = project(p);
    size = mix(.045, .085, aC.z)*3.1/clip.w; bias = .3;
    glow = .3;
  } else {
    /* --- сам цветок --- */
    vec3 n; float shade = 1.; vec3 mat; float base = .092;
    float wave = sin(v*7. - uLive*1.7 + aB.x)*.5 + .5;
    if (kind < 2.5) {
      p = sheet(u, v);
      float du = u > 0. ? -.06 : .06, dv = v > .5 ? -.02 : .02;
      vec3 pu = (sheet(u + du, v) - p)*sign(du), pv = (sheet(u, v + dv) - p)*sign(dv);
      n = turn(normalize(cross(pu, pv) + 1e-6));
    } else if (kind < 3.5) {
      vec3 T = normalize(stemAt(v + .01) - stemAt(v - .01));
      vec3 N = normalize(cross(T, vec3(0.,0.,1.))), B = cross(N, T);
      vec3 rad = N*cos(u) + B*sin(u);
      p = stemAt(v) + rad*mix(.052, .04, v);
      n = turn(rad);
      wave = pow(sin(v*9. - uLive*1.5)*.5 + .5, 3.);
    } else {
      float o = ease((uT - ${(BLOOM + 1.6).toFixed(2)})/3.5);        // тычинки
      float rr = sqrt(v)*.21*mix(.4, 1., o);
      p = H + X*cos(u)*rr + Z*sin(u)*rr + Y*(mix(.12, .36, o) - rr*rr*2.2 + aC.y*.05);
      n = vec3(0.,0.,1.);
    }

    // свет: тёплый сверху слева, холодный контровой
    float back = step(n.z, 0.);
    if (kind < 2.5 && back > .5) n = -n;
    float key = max(0., dot(n, normalize(vec3(-.45,.72,.6))));
    float rim = pow(1. - clamp(n.z, 0., 1.), 2.5);

    if (kind < .5) {
      float t = aB.y, o = petalOpen();
      float edge = max(smoothstep(.78, 1., abs(u))*smoothstep(.25, .6, v), smoothstep(.86, 1., v));
      vec3 deep = vec3(.50,.015,.17), mid = vec3(.98,.13,.40), pale = vec3(1.,.66,.77);
      mat = mix(deep, mid, smoothstep(.12, .62, v));
      mat = mix(mat, pale, smoothstep(.55, 1., v)*.62);
      mat = mix(mat, vec3(1.,.86,.88), edge*.75);
      mat = mix(mat, vec3(1.,.50,.16), (1. - smoothstep(.05, .42, v))*o*.8);
      shade = (.33 + .85*key)*mix(.55, 1., smoothstep(.1, .75, v)) + edge*.38 + rim*.12;
      shade *= mix(1., .82, back*step(.3, o));
      shade += (1. - smoothstep(0., .45, v))*o*.35*(1. - t*.5);
      shade *= .86 + .2*wave;
      mat = mix(mat, mat*vec3(.78,.55,1.35), rim*.55);
      mat = pow(mat, vec3(1. + max(0., .95 - shade)*1.3));   // тени насыщеннее, а не серее
    } else if (kind < 2.5) {
      float vein = kind < 1.5 ? 0. : max(1. - smoothstep(0., .12, abs(u)), .55*smoothstep(.80, 1., sin((v*1.05 - abs(u)*.2)*52.)));
      float edge = smoothstep(.85, 1., abs(u));
      mat = mix(vec3(.03,.36,.22), vec3(.30,.86,.42), clamp(key*.8 + vein*.5, 0., 1.));
      mat = mix(mat, vec3(.72,1.,.72), vein*.35 + edge*.35);
      shade = .22 + .72*key + vein*.35 + edge*.3 + rim*.12;
      shade *= .85 + .2*wave;
    } else if (kind < 3.5) {
      mat = mix(vec3(.06,.45,.26), vec3(.55,.98,.55), key);
      shade = .25 + .75*key + wave*.5;
      base = .072;
    } else {
      mat = mix(vec3(1.,.62,.15), vec3(1.,.93,.6), aC.z);
      shade = .9 + .4*sin(uLive*2. + seed*30.); glow = .5; base = .06; bias = .09;
    }

    // полёт: из дождя или вверх по стеблю, как сок
    float dur = 1.25 + .6*aC.y, e = clamp((uT - aC.w)/dur, 0., 1.), age = uT - aC.w - dur;
    if (e < 1.) {
      vec3 from;
      if (kind < 3. && fract(seed*7.7) < .55) {
        float s = mix(.12, kind > 1.5 ? leafAt() : 1., smoothstep(0., .62, e));
        float an = seed*40. + e*9.;
        from = stemAt(s) + vec3(cos(an), 0., sin(an))*(.07 + .1*seed);
        p = mix(from, p, smoothstep(.5, 1., e));
      } else {
        from = vec3((aC.y*2. - 1.)*uHalf.x, (aC.z*2. - 1. - uShift)*uHalf.y - e*.5, seed - .7);
        float q = e*e*(3. - 2.*e), an = sin(q*PI);
        p = mix(from, p, q) + vec3(cos(seed*50. + e*5.), sin(seed*50. + e*5.)*.5, sin(e*4. + seed*20.))*an*.28;
      }
      shade = mix(.75, shade, smoothstep(.65, 1., e));
      mat = mix(cool, mat, smoothstep(.55, 1., e));
      alpha = smoothstep(0., .18, e);
      bias = mix(1.2, bias, smoothstep(.8, 1., e));
    }
    glow += age < 0. ? 0. : exp(-age*3.2)*.6;

    // свечение кромок в момент раскрытия
    if (kind < .5) glow += sin(petalOpen()*PI)*.22*smoothstep(.4, 1., v);

    // мерцание отдельных символов
    float ph = uLive*.45 + seed*13., tw = hash(floor(ph) + seed*77.);
    shade *= .82 + .3*hash(seed + 21.);
    glow += step(.985, tw)*sin(fract(ph)*PI)*.9*uMotion;

    col = mat*shade;
    clip = project(p);
    size = base*(.9 + .2*hash(seed + 3.))*3.1/clip.w;
  }

  // какой это символ: редкие смены
  float rate = kind > 5.5 ? 1.1 : .28;
  float bit = step(.5, hash(floor(uLive*rate + seed*19.) + seed*311.));

  /* --- касание и волны от нажатия --- */
  vec2 q = clip.xy/clip.w, sc = vec2(uAsp, 1.);
  float unit = min(1., uAsp*1.3);
  vec2 d = (q - uPtr.xy)*sc/unit;
  float touch = uPtr.z*exp(-dot(d, d)/.045);
  q += d/(length(d) + .02)*touch*.075*unit/sc*(.5 + hash(seed + 8.));
  glow += touch*.55;
  for (int i = 0; i < 3; i++) {
    float ag = uRip[i].z;
    if (ag < 3.) {
      d = (q - uRip[i].xy)*sc/unit;
      float l = length(d), g = (l - ag*.95)/.1;
      g = exp(-g*g)*exp(-ag*1.3);
      q += d/(l + .02)*g*.06*unit/sc;
      glow += g*1.1;
      if (g > .25) bit = 1. - bit;
    }
  }
  if (kind > 5.5) alpha = alpha*(1. + glow*5.) + glow*.10;

  col = col*(1. + glow*1.1) + glow*.16*(col + .25);
  clip.xy = q*clip.w;
  clip.z = kind > 5.5 ? .99 : clip.z - bias*clip.w/5.;
  gl_Position = clip;
  if (alpha*uFade < .004) gl_Position = vec4(3., 3., 3., 1.);
  gl_PointSize = max(1., size*uPx);
  vCol = vec4(col, clamp(alpha, 0., 1.)*uFade);
  vBit = bit;
}`;

const FRAG = `
precision mediump float;
varying vec4 vCol; varying float vBit;
uniform sampler2D uTex; uniform float uGlow;
void main(){
  float a;
  if (uGlow > .5) a = 1. - smoothstep(.1, .5, length(gl_PointCoord - .5));
  else a = min(1., texture2D(uTex, vec2((gl_PointCoord.x + step(.5, vBit))*.5, gl_PointCoord.y), -.7).r*1.15);
  a *= vCol.a;
  gl_FragColor = vec4(vCol.rgb*a, a*.9);
}`;

const QUAD = `attribute vec2 aA; varying vec2 uv; void main(){ uv = aA*.5 + .5; gl_Position = vec4(aA, 0., 1.); }`;
const BLUR = `
precision mediump float; varying vec2 uv; uniform sampler2D s; uniform vec2 d;
void main(){
  vec4 c = texture2D(s, uv)*.227;
  c += (texture2D(s, uv + d*1.385) + texture2D(s, uv - d*1.385))*.316;
  c += (texture2D(s, uv + d*3.231) + texture2D(s, uv - d*3.231))*.0703;
  gl_FragColor = c;
}`;
const BACK = `
precision highp float; varying vec2 uv; uniform sampler2D s, s2; uniform vec2 k; uniform float g;
void main(){
  vec2 q = (uv*2. - 1. - vec2(0., k.y))*vec2(k.x, 1.);
  float r = length(q);
  vec3 c = mix(vec3(.040,.022,.066), vec3(.010,.011,.030), smoothstep(0., 1.5, r));
  c += vec3(.070,.010,.045)*g*exp(-r*r*1.6);
  c += texture2D(s, uv).rgb*.24 + texture2D(s2, uv).rgb*.55;
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5)/170.;
  gl_FragColor = vec4(c, 1.);
}`;

/* ---------- Точки и поверхности ---------- */
let rs = 20240;
const rnd = () => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return rs/4294967296; };
const GOLD = 2.399963;

function parts() {
  const list = [], N = 27;
  for (let i = 0; i < N; i++) {
    const t = i/(N - 1);
    list.push({ kind: 0, phi: i*GOLD, t, L: .46 + .80*Math.pow(t, .8), W: .27 + .33*t, s: 0, birth: BUD + .35 + (1 - t)*.5 });
  }
  for (let i = 0; i < 5; i++) list.push({ kind: 1, phi: i*Math.PI*2/5 + .3, t: 1, L: .52, W: .13, s: 0, birth: BUD - .2 });
  [[.45, .50, 1.36, .36], [2.75, .61, 1.26, .33], [.7, .76, .66, .19]].forEach((l, i) =>
    list.push({ kind: 2, phi: l[0], t: i/2, L: l[2], W: l[3], s: l[1], birth: LEAF + i*.35 }));
  return list;
}

const widthAt = (p, v) => p.kind === 0 ? p.W*Math.pow(v, .62)*Math.sqrt(Math.max(0, 1 - v**5))
  : p.kind === 1 ? p.W*Math.pow(v, .35)*Math.pow(1 - v, .75)
  : p.W*Math.pow(Math.max(0, Math.sin(Math.PI*Math.pow(v, .72))), 1.15);

function buildFlower(density) {
  const rows = [], put = (...a) => rows.push(a);
  const gx = .060/density, gy = .074/density;
  for (const p of parts()) {
    const n = Math.round(p.L/gy);
    for (let j = 0; j < n; j++) {
      const v = (j + .6)/n*.99, w = widthAt(p, v), m = Math.max(1, Math.round(2*w/gx));
      for (let i = 0; i < m; i++) {
        const u = m === 1 ? 0 : (i/(m - 1)*2 - 1)*.985 + (rnd() - .5)*.3/m;
        put(u, Math.min(.995, v + (rnd() - .5)*.3/n), p.kind, rnd(), p.phi, p.t, p.L, p.W, p.s, rnd(), rnd(), p.birth + v*1.6 + rnd()*.35);
      }
    }
  }
  for (let j = 0, n = Math.round(4.4/(gy*.8)); j < n; j++)
    for (let i = 0; i < 6; i++) put((i + (j % 2)*.5)/6*Math.PI*2, j/n, 3, rnd(), 0, 0, 0, 0, 0, rnd(), rnd(), STEM + j/n*2.2 + rnd()*.3);
  for (let i = 0; i < 90; i++) put(i*GOLD, (i + .5)/90, 4, rnd(), 0, 0, 0, 0, 0, rnd(), rnd(), BLOOM - .6 + rnd()*1.5);
  for (let i = 0; i < 150; i++) put(0, 0, 5, i/150, 0, 0, 0, 0, 0, rnd(), rnd(), 0);
  return new Float32Array(rows.flat());
}

function buildSolid() {
  const vert = [], idx = [];
  const grid = (nu, nv, f) => {
    const o = vert.length/12;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) vert.push(...f(i/nu, j/nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = o + j*(nu + 1) + i, b = a + nu + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  };
  for (const p of parts()) grid(10, 16, (x, y) => [x*2 - 1, y, p.kind, 0, p.phi, p.t, p.L, p.W, p.s, 0, 0, p.birth]);
  grid(8, 40, (x, y) => [x*Math.PI*2, y, 3, 0, 0, 0, 0, 0, 0, 0, 0, STEM]);
  return { v: new Float32Array(vert), i: new Uint16Array(idx) };
}

function buildRain(hw, hh) {
  const out = [], cols = Math.round(2*hw/.105), rows = Math.round(2*hh/.128);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    out.push((i + .5)/cols*2 - 1, (j + .5)/rows*2 - 1, 6, rnd(), i + 1, 0, 0, 0, 0, rnd(), rnd(), 0);
  return new Float32Array(out);
}

/* ---------- WebGL ---------- */
let gl, prog, blur, back, tex, buf, fbo, W = 0, Hh = 0, view, quality = 1, density = 0;

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  ['aA', 'aB', 'aC'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
    const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
  }
  return { p, u };
}

function glyphs() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 122px ui-monospace, "SF Mono", Menlo, Consolas, "Roboto Mono", monospace';
  ['0', '1'].forEach((ch, i) => {
    const m = x.measureText(ch), dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent)/2 || 0;
    x.fillText(ch, 64 + i*128, 64 + dy);
  });
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

function target(w, h, depth) {
  const t = gl.createTexture(), f = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  let r = null;
  if (depth) {
    r = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r);
  }
  return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); if (r) gl.deleteRenderbuffer(r); } };
}

const upload = (b, data, type = gl.ARRAY_BUFFER) => { gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); };

function setup() {
  gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: true, powerPreference: 'high-performance' });
  if (!gl) return false;
  prog = program(VERT, FRAG); blur = program(QUAD, BLUR); back = program(QUAD, BACK);
  tex = glyphs();
  buf = { flower: gl.createBuffer(), solid: gl.createBuffer(), index: gl.createBuffer(), rain: gl.createBuffer(), quad: gl.createBuffer() };
  const s = buildSolid();
  upload(buf.solid, s.v); upload(buf.index, s.i, gl.ELEMENT_ARRAY_BUFFER); buf.nIndex = s.i.length;
  upload(buf.quad, new Float32Array([-1, -1, 3, -1, -1, 3]));
  gl.depthFunc(gl.LEQUAL);
  fbo = null; W = 0; density = 0;
  resize();
  return true;
}

function resize() {
  const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
  if (!cw || !ch) return;
  let dpr = Math.min(devicePixelRatio || 1, 3);
  dpr = Math.min(dpr, Math.sqrt(3.4e6/(cw*ch)))*quality;
  const w = Math.max(1, Math.round(cw*dpr)), h = Math.max(1, Math.round(ch*dpr));
  if (w === W && h === Hh) return;
  const old = view && view.asp;
  W = canvas.width = w; Hh = canvas.height = h;
  // Кадр: на вертикальном экране цветок во всю ширину, на широком — по высоте
  const asp = w/h, hh = Math.max(1.42/asp, 2.18), hw = hh*asp;
  view = { asp, hh, hw, shift: asp < .8 ? .2 : .3 };
  view.base = -(1 + view.shift)*hh - .35;
  if (!buf.nRain || Math.abs(old - asp) > .002) { const r = buildRain(hw, hh); upload(buf.rain, r); buf.nRain = r.length/12; }
  const want = ch/hh > 200 ? 1.22 : 1;               // на большом экране символов больше
  if (want !== density) { density = want; const f = buildFlower(density); upload(buf.flower, f); buf.nFlower = f.length/12; }
  if (fbo) fbo.forEach(f => f.free());
  const k = Math.min(1, 300/Math.min(w, h)), a = Math.round(w*k), b = Math.round(h*k), c = Math.max(1, a >> 2), d = Math.max(1, b >> 2);
  fbo = [target(a, b, true), target(a, b), target(c, d), target(c, d)];
}

function bind(b) {
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i*16); }
}

function quad(pr, dst, src, setU) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null);
  gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : Hh);
  gl.useProgram(pr.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t);
  gl.uniform1i(pr.u.s, 0);
  setU(pr.u);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf.quad);
  gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* ---------- Состояние ---------- */
let T = 0, live = 0, last = 0, fade = 1, motion = 1;
const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0 };
const spin = { yaw: 0, vel: 0, drag: false, lx: 0 };
const rip = new Float32Array([0, 0, 9, 0, 0, 0, 9, 0, 0, 0, 9, 0]); let ripN = 0;

function scene(glow, h) {
  const u = prog.u;
  gl.useProgram(prog.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.uTex, 0);
  gl.uniform1f(u.uT, T); gl.uniform1f(u.uLive, live); gl.uniform1f(u.uMotion, motion); gl.uniform1f(u.uFade, fade);
  gl.uniform1f(u.uAsp, view.asp); gl.uniform2f(u.uHalf, view.hw, view.hh);
  gl.uniform1f(u.uShift, view.shift); gl.uniform1f(u.uBase, view.base);
  gl.uniform2f(u.uTurn, spin.yaw + Math.sin(live*.21)*.10, .10);
  gl.uniform3f(u.uPtr, ptr.x, ptr.y, ptr.on); gl.uniform4fv(u.uRip, rip);
  gl.uniform1f(u.uPx, h*.5*(glow ? 1.5 : 1)); gl.uniform1f(u.uGlow, glow ? 1 : 0);

  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);
  gl.uniform1f(u.uMode, 0); bind(buf.rain); gl.drawArrays(gl.POINTS, 0, buf.nRain);

  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(false, false, false, false);
  gl.uniform1f(u.uMode, 1); bind(buf.solid); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.index);
  gl.drawElements(gl.TRIANGLES, buf.nIndex, gl.UNSIGNED_SHORT, 0);

  gl.colorMask(true, true, true, true); gl.depthMask(false);
  gl.uniform1f(u.uMode, 0); bind(buf.flower); gl.drawArrays(gl.POINTS, 0, buf.nFlower);
  gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
}

function draw() {
  const [a, b, c, d] = fbo;
  gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.viewport(0, 0, a.w, a.h);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  scene(true, a.h);
  quad(blur, b, a, u => gl.uniform2f(u.d, 1/a.w, 0));
  quad(blur, a, b, u => gl.uniform2f(u.d, 0, 1/a.h));
  quad(blur, c, a, u => gl.uniform2f(u.d, 2/a.w, 0));
  quad(blur, d, c, u => gl.uniform2f(u.d, 0, 1/c.h));
  quad(blur, c, d, u => gl.uniform2f(u.d, 1.6/c.w, 0));
  quad(blur, d, c, u => gl.uniform2f(u.d, 0, 1.6/c.h));

  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, d.t);
  quad(back, null, a, u => {
    gl.uniform1i(u.s2, 1); gl.uniform2f(u.k, view.asp, view.shift);
    gl.uniform1f(u.g, Math.max(0, Math.min(1, (T - BLOOM)/4))*fade);
  });
  scene(false, Hh);
}

/* ---------- Кадр ---------- */
let slow = 0, seen = 0, before = 0, tuned = false;
// Если телефон не успевает — чуть снижаем чёткость, а не плавность. Если это не помогло
// (частоту кадров держит сам браузер, например в режиме экономии), возвращаем как было.
function tune(ms) {
  if (before && ms > before*.88) { quality = Math.min(1, quality/.8); tuned = true; }
  else if (ms > 21 && quality > .5) { before = ms; quality *= .8; }
  else { before = 0; return; }
  resize();
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = last ? now - last : 16; last = now;
  const dt = Math.min(raw, 50)/1000;
  if (gl.isContextLost() || !fbo) return;
  if (!tuned && raw < 200 && ++seen > 30) {
    slow += raw;
    if (seen === 80) { tune(slow/50); seen = 0; slow = 0; }
  }
  T += dt; live += dt*(motion ? 1 : .35);
  if (frozen !== null) { T = frozen; live = frozen; }
  if (motion) fade = 1; else { T = END + 5; fade = Math.min(1, fade + dt/2.5); }
  if (T > NOTE) note.classList.add('on');
  if (T > END) again.classList.add('on');

  const s = 1 - Math.exp(-dt*9);
  ptr.x += (ptr.tx - ptr.x)*s; ptr.y += (ptr.ty - ptr.y)*s; ptr.on += (ptr.want - ptr.on)*(1 - Math.exp(-dt*4));
  if (!spin.drag) { spin.vel *= Math.exp(-dt*2.2); spin.vel -= spin.yaw*dt*1.6; spin.yaw += spin.vel*dt; }
  spin.yaw = Math.max(-1.1, Math.min(1.1, spin.yaw));
  for (let i = 0; i < 3; i++) rip[i*4 + 2] = Math.min(9, rip[i*4 + 2] + dt);
  draw();
}

function start(full) {
  motion = full ? 1 : 0; T = full ? 0 : END + 5; live = full ? 0 : 20; fade = full ? 1 : 0;
  again.classList.remove('on'); note.classList.remove('on');
}

/* ---------- Касания ---------- */
const spot = e => { ptr.tx = e.clientX/innerWidth*2 - 1; ptr.ty = 1 - e.clientY/innerHeight*2; };
canvas.addEventListener('pointermove', e => {
  if (!e.isPrimary) return;
  spot(e);
  if (!ptr.want) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
  ptr.want = 1;
  if (spin.drag) {
    const dx = (e.clientX - spin.lx)/Math.min(innerWidth, 700)*2.2; spin.lx = e.clientX;
    spin.yaw += dx; spin.vel = spin.vel*.6 + dx*60*.4;
  }
});
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary) return;
  spot(e); ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.want = 1;
  spin.drag = true; spin.lx = e.clientX; spin.vel = 0;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  rip.set([ptr.x, ptr.y, 0, 0], ripN*4); ripN = (ripN + 1) % 3;
});
const release = e => {
  if (!e.isPrimary) return;
  spin.drag = false; if (e.pointerType !== 'mouse' || e.type === 'pointerleave') ptr.want = 0;
};
['pointerup', 'pointercancel', 'pointerleave'].forEach(n => canvas.addEventListener(n, release));
again.addEventListener('click', () => { start(true); again.blur(); });

/* ---------- Запасной вариант без WebGL ---------- */
function plain() {
  canvas.hidden = true; note.classList.add('on');
  const el = document.getElementById('plain'); el.hidden = false;
  let s = '';
  for (let y = -20; y <= 24; y++) {
    for (let x = -32; x <= 32; x++) {
      const px = x*.58, r = Math.hypot(px, y + 3), a = Math.atan2(y + 3, px);
      s += r < 9 + 7*Math.abs(Math.cos(a*2.5)) || (Math.abs(px) < .8 && y > 0) ? (Math.random() < .5 ? '0' : '1') : ' ';
    }
    s += '\n';
  }
  el.textContent = s;
}

let ok = false;
try { ok = setup(); } catch (err) { console.error(err); }
if (!ok) { plain(); return; }
addEventListener('resize', resize);
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', setup);
document.addEventListener('visibilitychange', () => { last = 0; seen = 0; slow = 0; });
start(!calm.matches);
requestAnimationFrame(frame);
})();
