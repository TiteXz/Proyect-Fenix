/* Núcleo de efectos: RNG con semilla, ruido GLSL, pools de partículas instanciadas (billboards), cintas (rayos/zarcillos),
   decals de suelo y cuerpos instanciados con física. Sin asignaciones por fotograma: todo son Float32Array reutilizados. */
let _rs = 1;
const RNG = { seed(s) { _rs = (s >>> 0) || 1; } };
function rnd() { _rs = (_rs + 0x6D2B79F5) >>> 0; let t = _rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const rr = (a, b) => a + (b - a) * rnd();
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const smooth01 = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const FXG = { setViewport() {} };

const GLSL_NOISE = `
float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
float fbm2(vec3 p){ float a=.5, s=0.; for(int i=0;i<2;i++){ s+=a*vn(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
// cuerpo negro: 0 negro → rojo → naranja → amarillo → blanco cálido (HDR)
vec3 bb(float t){ t = clamp(t, 0., 1.);
  vec3 c = mix(vec3(0.), vec3(.55,.03,0.), smoothstep(0.,.22,t));
  c = mix(c, vec3(1.,.28,.02), smoothstep(.2,.5,t)); c = mix(c, vec3(1.,.72,.2), smoothstep(.45,.75,t)); c = mix(c, vec3(1.,.95,.8), smoothstep(.72,1.,t));
  return c * (.12 + 3.0*t*t*t + 0.9*t*t); }
`;
/* uniformes compartidos (luz del sol y luces de hechizo en espacio de vista, tiempo) */
const FXU = { uTime: { value: 0 }, uLd: { value: new V(0, 1, 0) }, uLc: { value: new V(1, .95, .85) }, uAmb: { value: new V(.5, .6, .8) },
  uFxPos: { value: [new V(), new V()] }, uFxCol: { value: [new V(), new V()] },
  uFxPosW: { value: [new V(), new V()] }, uFxColW: { value: [new V(), new V()] }, uSunW: { value: new V(0.4, 0.8, 0.3) } };
const _lc = [new V(), new V()];   // luces de hechizo (mundo): xyz y color*intensidad (para materiales propios)
const LIGHTS = [{ p: new V(0, 2, 5), c: new THREE.Color(1, 1, 1), i: 0 }, { p: new V(0, 2, 5), c: new THREE.Color(1, 1, 1), i: 0 }];
function setLight(k, x, y, z, col, i) { const l = LIGHTS[k]; l.p.set(x, y, z); l.c.copy(col); l.i = i; }
function setLightRGB(k, x, y, z, r, g, b, i) { const l = LIGHTS[k]; l.p.set(x, y, z); l.c.setRGB(r, g, b); l.i = i; }

/* ---------- partículas ---------- */
const PVERT = `
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD;
varying vec2 vQ; varying vec4 vB; varying vec4 vC; varying vec3 vMV; varying vec2 vDir;
void main(){
  vec4 mv = viewMatrix * vec4(iA.xyz, 1.);
  vec2 q = position.xy; float s = iA.w; vec2 off;
  #ifdef STREAK
    vec3 vv = (viewMatrix * vec4(iD.xyz, 0.)).xyz; vec2 dir = vv.xy; float L = length(dir);
    dir = L > 1e-4 ? dir / L : vec2(1., 0.);
    float len = s * (1. + iD.w * L);
    off = dir * q.x * len + vec2(-dir.y, dir.x) * q.y * s; vDir = dir;
  #else
    float c = cos(iC.y), sn = sin(iC.y); off = vec2(c*q.x - sn*q.y, sn*q.x + c*q.y) * s; vDir = vec2(1., 0.);
  #endif
  mv.xy += off; vMV = mv.xyz; vQ = q; vB = iB; vC = iC;
  gl_Position = projectionMatrix * mv;
}`;
const PFRAG = {
  glow: `float r2 = dot(vQ,vQ); if (r2 > 1.) discard; float a = pow(1.-sqrt(r2), 2.) * .8 + exp(-r2*18.); a *= env;
    gl_FragColor = vec4(vB.rgb * vB.a * a, 0.);`,
  ember: `float r2 = dot(vQ,vQ); if (r2 > 1.) discard; float a = exp(-r2*7.) * env; float t = (1.-vC.x) * vB.a;
    gl_FragColor = vec4(bb(t) * a * vB.r * 1.1, 0.);`,
  streak: `if (abs(vQ.x) > 1. || abs(vQ.y) > 1.) discard; float a = exp(-vQ.y*vQ.y*8.) * pow(smoothstep(-1., .85, vQ.x), 1.6) * (1. - smoothstep(.8, 1., vQ.x)); a *= env;
    gl_FragColor = vec4(vB.rgb * vB.a * a * (.5 + .9*smoothstep(.3,.9,vQ.x)), 0.);`,
  flame: `float r = length(vQ * vec2(1., .7)); if (r > 1.) discard;
    float n = fbm(vec3(vQ*2.7 + vC.z*17., uTime*1.9 - vC.x*1.8));
    float d = smoothstep(0., .8, (1.-r)*1.3 + (n-.5)*1.25 - vC.x*.5);
    float heat = clamp(d * (1.-vC.x*.55) * vB.r * 1.0, 0., 1.);
    gl_FragColor = vec4(bb(heat) * vB.a * env * 0.42, d * env * vB.a * 0.8);`,
  smoke: `float r = length(vQ); if (r > 1.) discard;
    float n = fbm(vec3(vQ*1.7 + vC.z*23., vC.x*.7 + uTime*.12));
    float dens = smoothstep(0., .5, (1.-r)*1.35 + (n-.5)*1.0 - vC.x*.25);
    float a = dens * vB.a * env; if (a < .003) discard;
    vec3 nrm = normalize(vec3(vQ + (vec2(vn(vec3(vQ*2.2, vC.z*9.)), vn(vec3(vQ*2.2+5., vC.z*9.))) - .5)*.7, sqrt(max(0.,1.-r*r))*.9 + .1));
    vec3 lit = uAmb + uLc * pow(max(dot(nrm, uLd)*.5+.5, 0.), 1.6);
    for (int i = 0; i < 2; i++) { vec3 L = uFxPos[i] - vMV; float d2 = dot(L,L); lit += uFxCol[i] * max(dot(nrm, normalize(L))*.65+.35, 0.) / (1. + d2*.5) * .6; }
    vec3 col = vB.rgb * lit + bb(vC.w * (1.-vC.x)*(1.-vC.x) * (.5 + n)) * dens * .7;
    gl_FragColor = vec4(col * a, a);`,
  leaf: `vec2 s = vec2(vQ.x, vQ.y / (.3 + .7*abs(cos(vC.w + uTime*4. + vC.z*9.)))); float e = s.x*s.x*2.2 + s.y*s.y; if (e > 1.) discard;
    float vein = smoothstep(.06, 0., abs(s.y)) * .35; vec3 col = vB.rgb * (.55 + .5*dot(normalize(uLd), vec3(0.,1.,0.)) + uAmb*.4 + vein);
    for (int i = 0; i < 2; i++) { vec3 L = uFxPos[i] - vMV; col += vB.rgb * uFxCol[i] / (1. + dot(L,L)*.5) * .5; }
    float a = vB.a * env; gl_FragColor = vec4(col * a, a);`,
  star: `float x = abs(vQ.x), y = abs(vQ.y); float c1 = exp(-x*22.) * exp(-y*2.4) + exp(-y*22.) * exp(-x*2.4);
    vec2 d = vec2(vQ.x + vQ.y, vQ.x - vQ.y) * .7071; float c2 = (exp(-abs(d.x)*30.) * exp(-abs(d.y)*3.) + exp(-abs(d.y)*30.) * exp(-abs(d.x)*3.)) * .5;
    float r2 = dot(vQ,vQ); float a = (c1 + c2 + exp(-r2*14.)*1.5) * env * (1. - smoothstep(.8, 1., sqrt(r2)));
    gl_FragColor = vec4(vB.rgb * vB.a * a, 0.);`,
  heat: `float r = length(vQ); if (r > 1.) discard; vec2 o = vec2(vn(vec3(vQ*3., uTime*2.8)), vn(vec3(vQ*3.+9., uTime*2.8))) - .5;
    float f = smoothstep(1., .1, r); gl_FragColor = vec4(o * 2. * f * vB.a * .012 * env, 0., 0.);`,
  ring: `float r = length(vQ); float ring = smoothstep(.45, .75, r) * smoothstep(1., .8, r); vec2 dir = r > 1e-3 ? vQ / r : vec2(0.);
    gl_FragColor = vec4(dir * ring * vB.a * .02 * env, 0., 0.);`,
};
const _pmat = {};
function particleMaterial(mode) {
  if (_pmat[mode]) return _pmat[mode];
  const dist = mode === 'heat' || mode === 'ring';
  const m = new THREE.ShaderMaterial({
    defines: mode === 'streak' ? { STREAK: 1 } : {}, uniforms: Object.assign({ uFade: { value: 1.2 } }, FXU),
    vertexShader: PVERT,
    fragmentShader: `uniform float uTime, uFade; uniform vec3 uLd, uLc, uAmb; uniform vec3 uFxPos[2]; uniform vec3 uFxCol[2];
      varying vec2 vQ; varying vec4 vB; varying vec4 vC; varying vec3 vMV; varying vec2 vDir;
      ${GLSL_NOISE}
      void main(){ float env = smoothstep(0., .08, vC.x) * pow(max(1.-vC.x, 0.), uFade); ${PFRAG[mode]} }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: dist ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: dist ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
  });
  m.userData.fade = { smoke: 1.0, flame: 0.8, glow: 1.3, ember: 0.4, streak: 1.0, leaf: 0.3, star: 1.4, heat: 0.7, ring: 1.0 }[mode] || 1;
  m.uniforms.uFade = { value: m.userData.fade };
  return (_pmat[mode] = m);
}
const _quad = (() => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]); return g;
})();
const POOLS = [];
class Pool {
  constructor(max, mode, order) {
    this.max = max; this.mode = mode; this.n = 0; this.cx = 0; this.cy = 0; this.cz = 0;
    this.P = new Float32Array(max * 3); this.Vv = new Float32Array(max * 3);
    this.L = new Float32Array(max * 12);   // age, life, s0, s1, rot, spin, drag, grav, turb, seed, aux, stretch
    this.Cc = new Float32Array(max * 4);
    this.O = new Float32Array(max * 6);    // órbita: ángulo, vel. angular, radio0, vel. radial, altura, vel. vertical (+ pendiente en L[…] no; se usa O[5])
    this.OF = new Uint8Array(max);
    this.g = new THREE.InstancedBufferGeometry(); this.g.index = _quad.index; this.g.setAttribute('position', _quad.attributes.position);
    this.aA = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aB = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.aC = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aD = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.aA, this.aB, this.aC, this.aD]) a.setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('iA', this.aA); this.g.setAttribute('iB', this.aB); this.g.setAttribute('iC', this.aC); this.g.setAttribute('iD', this.aD);
    this.g.instanceCount = 0;
    const dist = mode === 'heat' || mode === 'ring';
    this.mesh = new THREE.Mesh(this.g, particleMaterial(mode)); this.mesh.frustumCulled = false; this.mesh.renderOrder = order || 1;
    if (dist) this.mesh.layers.set(1);
    this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh); POOLS.push(this);
  }
  // r,g,b,a: color HDR y alfa; aux: calor (humo) / fase de giro (hojas); stretch: alargado según velocidad (modo streak)
  emit(px, py, pz, vx, vy, vz, life, s0, s1, r, g, b, a, drag, grav, spin, aux, turb, stretch) {
    if (this.n >= this.max) return -1;
    const i = this.n++, i3 = i * 3, i4 = i * 4, i12 = i * 12;
    this.P[i3] = px; this.P[i3 + 1] = py; this.P[i3 + 2] = pz; this.Vv[i3] = vx; this.Vv[i3 + 1] = vy; this.Vv[i3 + 2] = vz;
    const L = this.L; L[i12] = 0; L[i12 + 1] = life; L[i12 + 2] = s0; L[i12 + 3] = s1; L[i12 + 4] = rnd() * 6.283; L[i12 + 5] = spin || 0; L[i12 + 6] = drag || 0; L[i12 + 7] = grav || 0;
    L[i12 + 8] = turb || 0; L[i12 + 9] = rnd(); L[i12 + 10] = aux || 0; L[i12 + 11] = stretch || 0;
    this.Cc[i4] = r; this.Cc[i4 + 1] = g; this.Cc[i4 + 2] = b; this.Cc[i4 + 3] = a; this.OF[i] = 0; return i;
  }
  // orbita analítica alrededor del centro (cx,cy,cz) del pool: ang, w (rad/s), radio r0, vr (m/s radial), altura h, vh, pendiente del radio con la altura
  orbit(i, ang, w, r0, vr, h, vh, slope) { if (i < 0) return; const o = i * 6; this.O[o] = ang; this.O[o + 1] = w; this.O[o + 2] = r0; this.O[o + 3] = vr; this.O[o + 4] = h; this.O[o + 5] = vh; this.L[i * 12 + 8] = slope; this.OF[i] = 1; }
  kill(i) {
    const j = --this.n; if (i === j) return;
    this.P.copyWithin(i * 3, j * 3, j * 3 + 3); this.Vv.copyWithin(i * 3, j * 3, j * 3 + 3); this.L.copyWithin(i * 12, j * 12, j * 12 + 12);
    this.Cc.copyWithin(i * 4, j * 4, j * 4 + 4); this.O.copyWithin(i * 6, j * 6, j * 6 + 6); this.OF[i] = this.OF[j];
  }
  clear() { this.n = 0; this.g.instanceCount = 0; }
  update(dt, time) {
    const { P, Vv, L, Cc, O, OF } = this, A = this.aA.array, Bq = this.aB.array, C = this.aC.array, D = this.aD.array;
    for (let i = 0; i < this.n;) {
      const i3 = i * 3, i12 = i * 12; L[i12] += dt;
      if (L[i12] >= L[i12 + 1]) { this.kill(i); continue; }
      const u = L[i12] / L[i12 + 1];
      if (OF[i]) {
        const o = i * 6; O[o] += O[o + 1] * dt; O[o + 4] += O[o + 5] * dt;
        const rad = Math.max(0.001, O[o + 2] + O[o + 3] * L[i12] + L[i12 + 8] * O[o + 4]);
        const nx = this.cx + Math.cos(O[o]) * rad, nz = this.cz + Math.sin(O[o]) * rad, ny = this.cy + O[o + 4];
        Vv[i3] = (nx - P[i3]) / dt; Vv[i3 + 1] = (ny - P[i3 + 1]) / dt; Vv[i3 + 2] = (nz - P[i3 + 2]) / dt;
        P[i3] = nx; P[i3 + 1] = ny; P[i3 + 2] = nz;
        if (L[i12] <= dt * 1.5) { Vv[i3] = Vv[i3 + 1] = Vv[i3 + 2] = 0; }
      } else {
        const k = Math.exp(-L[i12 + 6] * dt); Vv[i3] *= k; Vv[i3 + 1] = Vv[i3 + 1] * k + L[i12 + 7] * dt; Vv[i3 + 2] *= k;
        const tb = L[i12 + 8];
        if (tb > 0) { const s = L[i12 + 9] * 40, px = P[i3], py = P[i3 + 1], pz = P[i3 + 2];
          Vv[i3] += tb * dt * (Math.sin(py * 3.1 + time * 2.3 + s) + Math.sin(pz * 2.3 + time * 1.7 + s * 1.7));
          Vv[i3 + 1] += tb * dt * 0.5 * Math.sin(px * 2.7 + time * 2.9 + s * 2.3);
          Vv[i3 + 2] += tb * dt * (Math.sin(px * 3.3 + time * 2.1 + s * 0.7) + Math.sin(py * 2.1 + time * 1.3 + s * 2.9)); }
        P[i3] += Vv[i3] * dt; P[i3 + 1] += Vv[i3 + 1] * dt; P[i3 + 2] += Vv[i3 + 2] * dt;
      }
      L[i12 + 4] += L[i12 + 5] * dt;
      i++;
    }
    for (let i = 0; i < this.n; i++) {
      const i3 = i * 3, i4 = i * 4, i12 = i * 12, u = L[i12] / L[i12 + 1], e = 1 - (1 - u) * (1 - u);
      A[i4] = P[i3]; A[i4 + 1] = P[i3 + 1]; A[i4 + 2] = P[i3 + 2]; A[i4 + 3] = L[i12 + 2] + (L[i12 + 3] - L[i12 + 2]) * e;
      Bq[i4] = Cc[i4]; Bq[i4 + 1] = Cc[i4 + 1]; Bq[i4 + 2] = Cc[i4 + 2]; Bq[i4 + 3] = Cc[i4 + 3];
      C[i4] = u; C[i4 + 1] = L[i12 + 4]; C[i4 + 2] = L[i12 + 9]; C[i4 + 3] = L[i12 + 10];
      D[i4] = Vv[i3]; D[i4 + 1] = Vv[i3 + 1]; D[i4 + 2] = Vv[i3 + 2]; D[i4 + 3] = L[i12 + 11];
    }
    this.g.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (this.n > 0) { this.aA.needsUpdate = this.aB.needsUpdate = this.aC.needsUpdate = this.aD.needsUpdate = true; }
  }
  dispose() { scene.remove(this.mesh); this.g.dispose(); }
}

/* ---------- cintas (rayos, zarcillos): segmentos orientados a cámara en el vertex shader ---------- */
const RVERT = `attribute vec3 aP0; attribute vec3 aP1; attribute vec2 aC; attribute vec4 aS; varying float vSide; varying float vI; varying float vU; varying vec2 vX;
void main(){
  vec4 a = viewMatrix * vec4(aP0, 1.), b = viewMatrix * vec4(aP1, 1.);
  vec3 P = mix(a.xyz, b.xyz, aC.x); vec2 d = b.xy - a.xy; float L = length(d); d = L > 1e-6 ? d / L : vec2(1., 0.);
  float w = mix(aS.x, aS.y, aC.x);
  P.xy += vec2(-d.y, d.x) * aC.y * w + d * (aC.x * 2. - 1.) * w * .6;
  vSide = aC.y; vI = aS.z; vU = aS.w; vX = vec2(aC.x, 0.);
  gl_Position = projectionMatrix * vec4(P, 1.);
}`;
const RFRAG = {
  bolt: `float s = abs(vSide); float core = exp(-s*s*14.); float halo = exp(-s*s*2.6);
    vec3 c = vec3(.35,.55,1.) * halo * 1.3 + vec3(1.,.97,1.) * core * 3.2; gl_FragColor = vec4(c * vI, 0.);`,
  shadow: `float s = abs(vSide); float edge = smoothstep(.25, 1., s) * (1. - smoothstep(.95, 1., s));
    float n = vn(vec3(vU * 3., s * 2., uTime * .8)); float a = (1. - smoothstep(.8, 1., s)) * vI;
    vec3 rim = vec3(.55, .12, 1.4) * (edge * 1.6 + .25 * n) * vI;
    gl_FragColor = vec4(rim, clamp(a * .96, 0., 1.));`,
};
const _rmat = {};
function ribbonMaterial(mode) {
  if (_rmat[mode]) return _rmat[mode];
  return (_rmat[mode] = new THREE.ShaderMaterial({ uniforms: Object.assign({}, FXU), vertexShader: RVERT,
    fragmentShader: `uniform float uTime; varying float vSide; varying float vI; varying float vU; varying vec2 vX; ${GLSL_NOISE} void main(){ ${RFRAG[mode]} }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor,
    blendDst: mode === 'bolt' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: mode === 'bolt' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide }));
}
class Ribbons {
  constructor(maxSeg, mode, order) {
    this.max = maxSeg; this.n = 0; const m = maxSeg * 4;
    this.g = new THREE.BufferGeometry();
    this.p0 = new Float32Array(m * 3); this.p1 = new Float32Array(m * 3); this.s = new Float32Array(m * 4);
    const cc = new Float32Array(m * 2), idx = new Uint32Array(maxSeg * 6);
    for (let i = 0; i < maxSeg; i++) { const k = i * 4; cc.set([0, -1, 0, 1, 1, 1, 1, -1], k * 2); idx.set([k, k + 1, k + 2, k, k + 2, k + 3], i * 6); }
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3));
    this.a0 = new THREE.BufferAttribute(this.p0, 3), this.a1 = new THREE.BufferAttribute(this.p1, 3), this.as = new THREE.BufferAttribute(this.s, 4);
    for (const a of [this.a0, this.a1, this.as]) a.setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('aP0', this.a0); this.g.setAttribute('aP1', this.a1); this.g.setAttribute('aS', this.as); this.g.setAttribute('aC', new THREE.BufferAttribute(cc, 2));
    this.g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(this.g, ribbonMaterial(mode)); this.mesh.frustumCulled = false; this.mesh.renderOrder = order || 4; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  seg(ax, ay, az, bx, by, bz, w0, w1, k, u) {
    if (this.n >= this.max) return; const q = this.n++ * 4;
    for (let c = 0; c < 4; c++) { const o = (q + c) * 3; this.p0[o] = ax; this.p0[o + 1] = ay; this.p0[o + 2] = az; this.p1[o] = bx; this.p1[o + 1] = by; this.p1[o + 2] = bz;
      const s = (q + c) * 4; this.s[s] = w0; this.s[s + 1] = w1; this.s[s + 2] = k; this.s[s + 3] = u; }
  }
  commit() { this.g.setDrawRange(0, this.n * 6); this.mesh.visible = this.n > 0; this.a0.needsUpdate = this.a1.needsUpdate = this.as.needsUpdate = true; }
  dispose() { scene.remove(this.mesh); this.g.dispose(); }
}
// rayo por desplazamiento de punto medio: rellena buf (3*(n+1)) con n = 2^L segmentos
function jag(buf, n, ax, ay, az, bx, by, bz, disp) {
  buf[0] = ax; buf[1] = ay; buf[2] = az; buf[3 * n] = bx; buf[3 * n + 1] = by; buf[3 * n + 2] = bz;
  for (let step = n; step > 1; step >>= 1) {
    for (let i = 0; i < n; i += step) {
      const a = i * 3, b = (i + step) * 3, m = (i + (step >> 1)) * 3;
      buf[m] = (buf[a] + buf[b]) / 2 + (rnd() - 0.5) * 2 * disp; buf[m + 1] = (buf[a + 1] + buf[b + 1]) / 2 + (rnd() - 0.5) * 2 * disp * 0.6; buf[m + 2] = (buf[a + 2] + buf[b + 2]) / 2 + (rnd() - 0.5) * 2 * disp;
    }
    disp *= 0.55;
  }
}

/* ---------- decals de suelo (un plano grande por tipo, shader por modo) ---------- */
const DFRAG = {
  frost: `vec2 ab = uB - uA; float L2 = max(dot(ab,ab), 1e-4); float tt = clamp(dot(vW - uA, ab) / L2, 0., 1.); float d = length(vW - uA - ab*tt) / uW;
    float n = fbm(vec3(vW*2.2, 1.)); float dd = d + (n-.5)*.7; float prog = uGrow; float along = tt * (L2 > .01 ? 1. : 0.);
    float m = smoothstep(prog*1.2 - along*.9 + .05, prog*1.2 - along*.9 - .25, dd) ; m *= smoothstep(1.15, .55, dd) ;
    float fz = fbm(vec3(vW*7., 3.)); float veins = smoothstep(.1, 0., abs(vn(vec3(vW*9.,5.)) - .5)) * .6;
    float sp = pow(vn(vec3(vW*55., 8.)), 14.) * 9.;
    vec3 col = mix(vec3(.62,.80,.95), vec3(.95,.98,1.), fz + veins); float a = m * (.28 + .55*fz + veins*.5) * uAlpha;
    gl_FragColor = vec4(col * a * .8 + vec3(.6,.85,1.) * sp * m * uAlpha, a);`,
  burn: `float d = length(vW - uB) / uW; float n = fbm(vec3(vW*3.5, 2.)); float sc = smoothstep(1.05, .15, d + (n-.5)*.8) * smoothstep(0., .12, uGrow);
    float cr = smoothstep(.1, 0., abs(fbm(vec3(vW*6.5, 4.)) - .5)) * sc * uGlow; float a = sc * .82 * uAlpha;
    gl_FragColor = vec4(vec3(.03,.022,.018) * a + bb(cr * (1.-d*.5)) * cr * 1.4, a);`,
  crack: `vec2 ab = uB - uA; float L2 = max(dot(ab,ab), 1e-4); float tt = dot(vW - uA, ab) / L2; float d = length(vW - uA - ab*clamp(tt,0.,1.)) / uW; float grow = smoothstep(uGrow, uGrow - .12, tt) * step(-.05, tt);
    if (L2 < .05) { d = length(vW - uB) / uW; grow = smoothstep(uGrow*1.3, uGrow*1.3 - .3, d); } float n = fbm(vec3(vW*3.2, 6.)); float big = smoothstep(.05, 0., abs(n - .5)); float fine = smoothstep(.04, 0., abs(fbm(vec3(vW*9., 7.)) - .5));
    float m = (big + fine*.6) * smoothstep(1.1, .1, d + (fbm(vec3(vW*2., 9.))-.5)*.6) * grow; float dust = smoothstep(1.1, .2, d) * grow * .22 * fbm(vec3(vW*4., 1.));
    float a = clamp(m * .95 + dust, 0., 1.) * uAlpha; gl_FragColor = vec4(vec3(.02,.014,.01) * a * (m > .1 ? 1. : 1.5) + vec3(.2,.15,.1) * dust * uAlpha * .5, a);`,
  ion: `float d = length(vW - uB) / uW; float n = fbm(vec3(vW*5., uT*3.)); float ln = smoothstep(.07, 0., abs(n - .5)) * smoothstep(1., .1, d);
    float sc = smoothstep(.55, .0, d + (fbm(vec3(vW*4.,3.))-.5)*.5) * .55; float g = exp(-d*d*5.) * uGlow;
    vec3 em = vec3(.45,.65,1.) * (ln * 3. + g * .7) * uGlow + vec3(1.) * ln * ln * uGlow * 3.; float a = sc * uAlpha;
    gl_FragColor = vec4(vec3(.02) * a + em, a);`,
  ring: `float r = length(vW - uB) / uW; float rg = smoothstep(.07, 0., abs(r - uGrow)) ; float disc = smoothstep(uGrow, uGrow - .6, r) * smoothstep(1.1, .2, r);
    float ang = atan(vW.y - uB.y, vW.x - uB.x); float tick = smoothstep(.5, .9, sin(ang * 24. + r * 10.)) * smoothstep(.12, .0, abs(r - uGrow * .72));
    vec3 col = vec3(1., .85, .5) * (rg * 3.5 + tick * 2.2 + disc * .55) * uGlow; gl_FragColor = vec4(col, 0.);`,
  stain: `float r = length(vW - uB) / uW; float n = fbm(vec3(vW*3., uT*.3)); float m = smoothstep(uGrow, uGrow - .5, r + (n-.5)*.45); float edge = smoothstep(.1, .0, abs(r + (n-.5)*.45 - uGrow*.85));
    float a = m * .85 * uAlpha; gl_FragColor = vec4(vec3(.5,.1,1.3) * edge * uAlpha * .5, a);`,
};
class Decal {
  constructor(mode, size, cx, cz) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uW: { value: 1 }, uGrow: { value: 0 }, uAlpha: { value: 0 }, uGlow: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec2 uA, uB; uniform float uW, uGrow, uAlpha, uGlow, uT; varying vec2 vW; ${GLSL_NOISE} void main(){ ${DFRAG[mode]} }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor,
      blendDst: mode === 'ring' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.mat); this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.set(cx, 0.015, cz); this.mesh.renderOrder = 0; this.mesh.visible = false; scene.add(this.mesh);
    this.u = this.mat.uniforms;
  }
  set(ax, az, bx, bz, w, grow, alpha, glow, t) { const u = this.u; u.uA.value.set(ax, az); u.uB.value.set(bx, bz); u.uW.value = w; u.uGrow.value = grow; u.uAlpha.value = alpha; u.uGlow.value = glow; u.uT.value = t || 0; this.mesh.visible = alpha > 0.002 || glow > 0.002; }
  hide() { this.mesh.visible = false; }
  dispose() { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

/* ---------- cuerpos instanciados con física (rocas, cristales, fragmentos de hielo) ---------- */
const _m4 = new THREE.Matrix4(), _q = new Q(), _p = new V(), _s = new V(), _ax = new V(), _qd = new Q();
class Bodies {
  constructor(geo, mat, max, castShadow) {
    this.max = max; this.n = 0; this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = !!castShadow; this.mesh.receiveShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.P = new Float32Array(max * 3); this.Vv = new Float32Array(max * 3); this.Qt = new Float32Array(max * 4); this.W = new Float32Array(max * 3);
    this.S = new Float32Array(max * 3); this.F = new Float32Array(max * 10);   // delay, age, life, grow, rad, bounce, fall(gravedad), fade, state, tilt
    scene.add(this.mesh);
  }
  // sx,sy,sz: escala final; delay: espera antes de aparecer; life: vida total; grow: tiempo de crecimiento (0 = sin crecimiento)
  spawn(px, py, pz, vx, vy, vz, qx, qy, qz, qw, wx, wy, wz, sx, sy, sz, delay, life, grow, rad, bounce, grav, fade, r, g, b) {
    if (this.n >= this.max) return -1; const i = this.n++, i3 = i * 3, i4 = i * 4, i10 = i * 10;
    this.P.set([px, py, pz], i3); this.Vv.set([vx, vy, vz], i3); this.Qt.set([qx, qy, qz, qw], i4); this.W.set([wx, wy, wz], i3); this.S.set([sx, sy, sz], i3);
    this.F.set([delay, 0, life, grow, rad, bounce, grav, fade, 0, 0], i10); this.mesh.instanceColor.setXYZ(i, r, g, b); return i;
  }
  kill(i) {
    const j = --this.n; if (i === j) return;
    for (const [a, k] of [[this.P, 3], [this.Vv, 3], [this.Qt, 4], [this.W, 3], [this.S, 3], [this.F, 10]]) a.copyWithin(i * k, j * k, j * k + k);
    this.mesh.instanceColor.setXYZ(i, this.mesh.instanceColor.getX(j), this.mesh.instanceColor.getY(j), this.mesh.instanceColor.getZ(j));
  }
  clear() { this.n = 0; this.mesh.count = 0; }
  update(dt) {
    const { P, Vv, Qt, W, S, F } = this;
    for (let i = 0; i < this.n;) {
      const i3 = i * 3, i4 = i * 4, i10 = i * 10;
      if (F[i10] > 0) { F[i10] -= dt; i++; continue; }
      F[i10 + 1] += dt;
      if (F[i10 + 1] >= F[i10 + 2]) { this.kill(i); continue; }
      if (F[i10 + 8] === 0) {   // en movimiento
        if (F[i10 + 6] !== 0) Vv[i3 + 1] += F[i10 + 6] * dt;
        P[i3] += Vv[i3] * dt; P[i3 + 1] += Vv[i3 + 1] * dt; P[i3 + 2] += Vv[i3 + 2] * dt;
        const rad = F[i10 + 4] * Math.min(S[i3], S[i3 + 1], S[i3 + 2]) * 1.0 + 0, floor = rad;
        if (F[i10 + 6] !== 0 && P[i3 + 1] < floor && Vv[i3 + 1] < 0) {
          P[i3 + 1] = floor; const bn = F[i10 + 5];
          if (Math.abs(Vv[i3 + 1]) < 1.1) { F[i10 + 8] = 1; Vv[i3] = Vv[i3 + 1] = Vv[i3 + 2] = 0; W[i3] = W[i3 + 1] = W[i3 + 2] = 0; }
          else { Vv[i3 + 1] *= -bn; Vv[i3] *= 0.62; Vv[i3 + 2] *= 0.62; W[i3] *= 0.6; W[i3 + 1] *= 0.6; W[i3 + 2] *= 0.6; }
        }
        const wl = Math.hypot(W[i3], W[i3 + 1], W[i3 + 2]);
        if (wl > 1e-4) { _ax.set(W[i3] / wl, W[i3 + 1] / wl, W[i3 + 2] / wl); _qd.setFromAxisAngle(_ax, wl * dt); _q.set(Qt[i4], Qt[i4 + 1], Qt[i4 + 2], Qt[i4 + 3]); _q.premultiply(_qd).normalize(); Qt[i4] = _q.x; Qt[i4 + 1] = _q.y; Qt[i4 + 2] = _q.z; Qt[i4 + 3] = _q.w; }
      }
      i++;
    }
    for (let i = 0; i < this.n; i++) {
      const i3 = i * 3, i4 = i * 4, i10 = i * 10;
      const age = F[i10 + 1], life = F[i10 + 2], gr = F[i10 + 3], fd = F[i10 + 7];
      let k = F[i10] > 0 ? 0 : gr > 0 ? EASE.b(clamp01(age / gr)) : 1;
      if (fd > 0) k *= 1 - smooth01((age - (life - fd)) / fd);
      _p.set(P[i3], P[i3 + 1], P[i3 + 2]); _q.set(Qt[i4], Qt[i4 + 1], Qt[i4 + 2], Qt[i4 + 3]);
      const kk = Math.max(k, 0.0001); _s.set(S[i3] * kk, S[i3 + 1] * kk, S[i3 + 2] * kk);
      _m4.compose(_p, _q, _s); this.mesh.setMatrixAt(i, _m4);
    }
    this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}
// (el reordenado de instanceColor al compactar no es necesario: m <= i y se copia el color de i a m)
function fxSyncUniforms() {
  FXU.uTime.value = (FXU.uTime.value + DT) % 1000;
  camera.updateMatrixWorld(); const mi = camera.matrixWorldInverse;
  FXU.uLd.value.copy(sun.position).sub(sun.target.position).normalize().transformDirection(mi);
  FXU.uLc.value.set(1.0, 0.92, 0.78).multiplyScalar(0.9); FXU.uAmb.value.set(0.42, 0.5, 0.64);
  for (let k = 0; k < 2; k++) {
    const l = LIGHTS[k]; FXU.uFxPos.value[k].copy(l.p).applyMatrix4(mi); FXU.uFxCol.value[k].set(l.c.r, l.c.g, l.c.b).multiplyScalar(l.i * 0.06);
  }
  FXU.uSunW.value.copy(sun.position).sub(sun.target.position).normalize();
  for (let k = 0; k < 2; k++) { FXU.uFxPosW.value[k].copy(LIGHTS[k].p); FXU.uFxColW.value[k].set(LIGHTS[k].c.r, LIGHTS[k].c.g, LIGHTS[k].c.b).multiplyScalar(LIGHTS[k].i * 0.05); }
  fxL1.position.copy(LIGHTS[0].p); fxL1.color.copy(LIGHTS[0].c); fxL1.intensity = LIGHTS[0].i;
  fxL2.position.copy(LIGHTS[1].p); fxL2.color.copy(LIGHTS[1].c); fxL2.intensity = LIGHTS[1].i;
}
