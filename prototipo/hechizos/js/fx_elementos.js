/* Elementos: fuego, rayo, hielo, tierra, aire, luz, sombra. Cada uno: begin(forma), event(nombre), update(dt, tCast), busy(), reset(). */
const ANCH = { mid: new V(), dir: new V(), pl: new V(), pr: new V(), up: new V() };
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _col = new THREE.Color();
const cnt = n => Math.floor(n * Qc.n + rnd());
function anchors() { ANCH.pl.copy(PF.l.c); ANCH.pr.copy(PF.r.c); ANCH.mid.addVectors(ANCH.pl, ANCH.pr).multiplyScalar(0.5); }
function dirTo(out, from, to) { return out.subVectors(to, from).normalize(); }

/* pools globales */
const smokeP = new Pool(260, 'smoke', 1), flameP = new Pool(520, 'flame', 2), leafP = new Pool(90, 'leaf', 2), glowP = new Pool(520, 'glow', 3), emberP = new Pool(300, 'ember', 3),
  streakP = new Pool(320, 'streak', 3), starP = new Pool(8, 'star', 4), heatP = new Pool(24, 'heat'), ringP = new Pool(16, 'ring');
const dBurn = new Decal('burn', 16, 0, 5), dFrost = new Decal('frost', 18, 0, 5), dCrack = new Decal('crack', 18, 0, 5), dIon = new Decal('ion', 16, 0, 5),
  dRing = new Decal('ring', 16, 0, 5), dStain = new Decal('stain', 16, 0, 5);
const DECALS = [dBurn, dFrost, dCrack, dIon, dRing, dStain];

/* bola/columna volumétrica de fuego: ray marching con fbm 3D y gradiente de cuerpo negro */
class VolBall {
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uC: { value: new V() }, uR: { value: 0.2 }, uRp: { value: 0.3 }, uStretch: { value: 1 }, uInt: { value: 1 }, uSteps: { value: 16 }, uTime: FXU.uTime, uSeed: { value: 0 }, uCool: { value: 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 uC; uniform float uR, uRp, uStretch, uInt, uSteps, uTime, uSeed, uCool; varying vec3 vW; ${GLSL_NOISE}
        void main(){
          vec3 ro = cameraPosition, rd = normalize(vW - ro); vec3 oc = ro - uC; float b = dot(oc, rd), c = dot(oc, oc) - uRp*uRp, h = b*b - c; if (h < 0.) discard;
          h = sqrt(h); float t0 = max(-b - h, 0.), t1 = -b + h; float dt = (t1 - t0) / uSteps;
          float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          vec3 acc = vec3(0.); float tr = 1.;
          for (int i = 0; i < 32; i++) { if (float(i) >= uSteps) break;
            vec3 p = ro + rd * (t0 + (float(i) + jit) * dt); vec3 q = (p - uC) / uR; q.y /= uStretch;
            float r = length(q); float n = fbm(vec3(q.x*1.5, q.y*1.5*min(uStretch,1.6) - uTime*2.6 - uSeed, q.z*1.5));
            float shape = 1.3 - r; float dens = clamp((shape + (n - .5)*1.25 - max(q.y, 0.)*.12) * 1.6, 0., 1.);
            float temp = clamp(dens * (1.2 - r*.5) + (n - .5)*.18 - uCool, 0., 1.);
            float a = 1. - exp(-dens * 5.5 * dt / uR); acc += tr * bb(temp) * a * .85; tr *= 1. - a; if (tr < .02) break;
          }
          acc *= uInt; gl_FragColor = vec4(acc, (1. - tr) * min(uInt, 1.)); }`,
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; scene.add(this.mesh);
  }
  set(x, y, z, R, stretch, inten) {
    const u = this.mat.uniforms; u.uC.value.set(x, y, z); u.uR.value = R; u.uStretch.value = stretch; u.uInt.value = inten; u.uSteps.value = Qc.steps; const rp = R * 1.75;
    u.uRp.value = rp; this.mesh.position.set(x, y, z); this.mesh.scale.set(rp, rp * stretch, rp); this.mesh.visible = inten > 0.01 && R > 0.005;
  }
  hide() { this.mesh.visible = false; }
}
const volA = new VolBall(), volB = new VolBall();

const E = {};
const hitCol = new THREE.Color();
function flick(t, s) { return 0.75 + 0.25 * Math.sin(t * 31 + s) * Math.sin(t * 17.3 + s * 2.1) + 0.12 * Math.sin(t * 57 + s * 3.7); }

/* ============================== FUEGO ============================== */
const F = { charge: 0, rel: false, p: new V(), v: new V(), t: 0, imp: -1, tail: 0, fuse: -1, fz: 0, pil: -1, seed: 0 };
E.fuego = {
  begin() { F.charge = 0; F.rel = false; F.imp = -1; F.tail = 0; F.fuse = -1; F.pil = -1; },
  reset() { volA.hide(); volB.hide(); F.imp = -1; F.tail = 0; F.fuse = -1; F.pil = -1; F.rel = false; F.charge = 0; },
  event(n) {
    if (n === 'suelta') {
      anchors(); F.rel = true; F.t = 0;
      if (FX.form === 0) { F.p.copy(ANCH.mid); dirTo(F.v, F.p, TGT_AIM).multiplyScalar(15); }
      else { F.fuse = 0; F.fz = 0.9; }
    }
  },
  update(dt, ct, casting) {
    const t = FX.t;
    if (casting && !F.rel && ct > 0.12) {   // carga entre las manos
      anchors(); F.charge = clamp01((ct - 0.12) / 0.9); const k = smooth01(F.charge);
      const R = 0.015 + 0.13 * k; volA.set(ANCH.mid.x, ANCH.mid.y, ANCH.mid.z, R, 1.05, 0.4 + 0.6 * k);
      const n = cnt(2 + 3 * k);
      for (let i = 0; i < n; i++) { _a.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(R * rr(1.0, 2.2));
        flameP.emit(ANCH.mid.x + _a.x, ANCH.mid.y + _a.y, ANCH.mid.z + _a.z, _a.x * -.4, 0.7 + rnd() * 0.8, _a.z * -.4, rr(0.35, 0.6), 0.05 + 0.06 * k, 0.02, 1, 1, 1, 0.9, 1.5, 2.5, 0, 0, 1.2); }
      if (rnd() < 0.6 * Qc.n) { _a.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(0.5 * rr(0.6, 1.2)); const e = emberP.emit(ANCH.mid.x + _a.x, ANCH.mid.y + _a.y, ANCH.mid.z + _a.z, -_a.x * 2.2, -_a.y * 2.2, -_a.z * 2.2, rr(0.25, 0.4), 0.025, 0.012, 1.3, 1, 1, 1, 0.6, 0, 0, 0, 0); }
      heatP.n < 3 && heatP.emit(ANCH.mid.x, ANCH.mid.y + 0.05, ANCH.mid.z, 0, 0.3, 0, 0.12, R * 5, R * 6, 1, 1, 1, 0.5 * k, 0, 0, 0, 0, 0);
      setLightRGB(0, ANCH.mid.x, ANCH.mid.y, ANCH.mid.z + 0.2, 1, 0.5, 0.15, 6 * k * flick(t, 1));
      setLightRGB(1, ANCH.mid.x, ANCH.mid.y, ANCH.mid.z, 1, 0.5, 0.15, 0);
    }
    if (F.rel && FX.form === 0 && F.imp < 0) {   // bola en vuelo
      F.t += dt; F.p.addScaledVector(F.v, dt);
      const R = 0.26 + 0.02 * Math.sin(t * 20), sp = Math.min(1, F.t * 6);
      volA.set(F.p.x, F.p.y, F.p.z, R, 1.2, 1);
      const n = cnt(4);
      for (let i = 0; i < n; i++) {   // estela: llamas que suben por convección + brasas + humo
        _a.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(R * 1.4);
        const back = rnd() * dt;
        flameP.emit(F.p.x + _a.x - F.v.x * back, F.p.y + _a.y - F.v.y * back, F.p.z + _a.z - F.v.z * back, _a.x * 1.5 + F.v.x * 0.06, 0.7 + rnd() * 1.3, _a.z * 1.5 + F.v.z * 0.06, rr(0.3, 0.6), 0.13, 0.04, 0.6, 1, 1, 0.8, 1.4, 3.0, 0, 0, 1.3);
      }
      if (rnd() < 0.8 * Qc.n) emberP.emit(F.p.x + (rnd() - .5) * R, F.p.y + (rnd() - .5) * R, F.p.z + (rnd() - .5) * R, (rnd() - .5) * 2 - F.v.x * 0.03, rnd() * 1.6, (rnd() - .5) * 2 - F.v.z * 0.04, rr(0.7, 1.6), 0.03, 0.01, 1.5, 1, 1, 1, 0.5, -0.8, 0, 0, 2.5);
      if (rnd() < 0.55 * Qc.n) smokeP.emit(F.p.x - F.v.x * 0.04 + (rnd() - .5) * 0.1, F.p.y + (rnd() - .5) * 0.1, F.p.z - F.v.z * 0.04, (rnd() - .5) * 0.4, 0.5 + rnd() * 0.5, (rnd() - .5) * 0.4, rr(1.4, 2.4), 0.18, 0.6, 0.1, 0.09, 0.085, 0.5, 0.8, 0.55, (rnd() - .5) * 1.2, 0.6, 0.35, 0);
      if (heatP.n < 10 && (FX.fc & 1) === 0) heatP.emit(F.p.x, F.p.y + 0.1, F.p.z, 0, 0.4, 0, 0.25, 0.55, 0.8, 1, 1, 1, 1, 0, 0, 0, 0, 0);
      setLightRGB(0, F.p.x, F.p.y + 0.1, F.p.z, 1, 0.5, 0.16, 12 * flick(t, 2) * sp);
      if (F.p.z >= TGT_AIM.z - 0.35) fuegoImpacto(F.p.x, F.p.y, TGT_AIM.z - 0.3, 0);
    }
    if (F.fuse >= 0) {   // mecha de fuego por el suelo hacia el objetivo (forma 1)
      F.fuse += dt; const v = 21; const prevZ = F.fz; F.fz += v * dt; const steps = Math.max(1, Math.round((F.fz - prevZ) / 0.25));
      for (let s = 0; s < steps; s++) {
        const z = prevZ + (F.fz - prevZ) * (s + 1) / steps; const n = cnt(3);
        for (let i = 0; i < n; i++) flameP.emit((rnd() - .5) * 0.3, 0.08 + rnd() * 0.12, z, (rnd() - .5) * 0.8, 0.6 + rnd() * 1.4, -1 + rnd() * 0.5, rr(0.35, 0.7), 0.2, 0.05, 0.6, 1, 1, 0.8, 1.5, 3, 0, 0, 1.2);
        if (rnd() < 0.5 * Qc.n) emberP.emit((rnd() - .5) * 0.4, 0.1, z, (rnd() - .5) * 2, 1 + rnd() * 2, (rnd() - .5) * 2, rr(0.5, 1.1), 0.03, 0.01, 1.5, 1, 1, 1, 0.5, -1, 0, 0, 2);
        if (rnd() < 0.35 * Qc.n) smokeP.emit((rnd() - .5) * 0.3, 0.15, z, (rnd() - .5) * 0.4, 0.4, 0, rr(1.2, 2), 0.2, 0.6, 0.15, 0.13, 0.12, 0.45, 0.8, 0.5, 0.3, 0.6, 0.3, 0);
      }
      setLightRGB(0, 0, 0.5, F.fz, 1, 0.5, 0.16, 9 * flick(t, 3));
      if (F.fz >= TGT.z - 0.4) { F.fuse = -1; fuegoImpacto(0, 0.9, TGT.z, 1); }
    }
    if (F.imp >= 0) {
      F.imp += dt; const u = F.imp;
      if (FX.form === 0) {   // explosión: bola volumétrica que se expande y se enfría
        const R = 0.2 + 1.0 * (1 - Math.exp(-u * 7)); const inten = Math.max(0, 1 - u / 0.7) * 0.75; volB.mat.uniforms.uCool.value = Math.min(0.55, 0.2 + u * 0.9); volB.set(F.p.x, 1.05 + u * 0.7, F.p.z, R, 1.1 + u, inten);
      } else {   // pilar: columna alta que arde ~1.4 s
        const grow = 1 - Math.exp(-u * 8), fall = 1 - smooth01((u - 1.1) / 0.6); const R = (0.45 + 0.07 * Math.sin(u * 17)) * (0.4 + 0.6 * grow) * (0.3 + 0.7 * fall);
        volB.set(F.p.x, 0.2 + 1.5 * grow, F.p.z, R, 2.6, Math.max(0, fall) * 1.0);
        if (u < 1.5) { const n = cnt(7 * fall); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = rnd() * 0.5;
          flameP.emit(F.p.x + Math.cos(a) * r, 0.1 + rnd() * 0.5, F.p.z + Math.sin(a) * r, (rnd() - .5) * 0.8, 3 + rnd() * 3, (rnd() - .5) * 0.8, rr(0.5, 1.0), 0.28, 0.1, 0.5, 1, 1, 0.8, 0.8, 4, 0, 0, 1.5); }
          if (rnd() < 0.7 * Qc.n) emberP.emit(F.p.x + (rnd() - .5) * 0.8, 0.5, F.p.z + (rnd() - .5) * 0.8, (rnd() - .5) * 2, 2 + rnd() * 4, (rnd() - .5) * 2, rr(0.8, 1.8), 0.03, 0.01, 1.6, 1, 1, 1, 0.4, 0, 0, 0, 2.5);
          if (rnd() < 0.5 * Qc.n) smokeP.emit(F.p.x + (rnd() - .5) * 0.6, 1.2 + rnd() * 1.2, F.p.z + (rnd() - .5) * 0.6, (rnd() - .5) * 0.8, 1.5 + rnd(), (rnd() - .5) * 0.8, rr(1.8, 3), 0.4, 1.4, 0.14, 0.13, 0.12, 0.5, 0.7, 0.6, 0.3, 0.7, 0.4, 0); }
      }
      const fl = Math.max(0, 1 - u / 1.2);
      setLightRGB(0, F.p.x, 1.0 + (FX.form ? 1 : 0), F.p.z - 0.8, 1, 0.52, 0.18, (FX.form ? 9 : 12) * fl * fl * flick(t, 4) + 5 * Math.max(0, 1 - u / 3.5));
      setLightRGB(1, F.p.x, 0.4, F.p.z, 1, 0.35, 0.1, 5 * Math.max(0, 1 - u / 3.2) * flick(t, 5));
      GRADE.flash = Math.max(0, 0.22 * (1 - u / 0.14));
      if (u > 0.7 && FX.form === 0) volB.hide();
      // quemadura del suelo y brasas persistentes
      const bw = FX.form ? 2.2 : 1.7;
      dBurn.set(0, 0, F.p.x, F.p.z, bw, 1, clamp01(1 - (u - 14) / 4) * smooth01(u / 0.2), Math.max(0, 1 - u / 5) * 1.0, u);
      if (u < 3 && rnd() < 0.5 * Qc.n) { const a = rnd() * 6.283, r = rnd() * 0.7; flameP.emit(F.p.x + Math.cos(a) * r, 0.05, F.p.z + Math.sin(a) * r, 0, 0.8 + rnd(), 0, rr(0.4, 0.8), 0.18, 0.04, 0.8, 1, 1, 0.8, 1.2, 2.5, 0, 0, 1); }
      if (u < 3 && rnd() < 0.2 * Qc.n) smokeP.emit(F.p.x + (rnd() - .5) * 0.6, 0.3, F.p.z + (rnd() - .5) * 0.6, (rnd() - .5) * 0.3, 0.7, 0, rr(1.8, 3), 0.3, 1.0, 0.14, 0.13, 0.12, 0.4, 0.5, 0.5, 0.3, 0.4, 0.3, 0);
    }
  },
  busy: () => F.imp >= 0 && F.imp < 4.5 || F.fuse >= 0 || (F.rel && F.imp < 0),
};
const TGT = TARGET;
function fuegoImpacto(x, y, z, form) {
  F.imp = 0; F.p.set(x, y, z); F.rel = true; volA.hide();
  const big = form === 1;
  for (let i = 0, n = cnt(big ? 24 : 36); i < n; i++) { _a.set(rnd() - .5, rnd() * 0.6 - 0.1, rnd() - .5).normalize();
    const s = rr(2, big ? 4 : 6); flameP.emit(x, 0.5, z, _a.x * s, _a.y * s + 1, _a.z * s, rr(0.5, 1.0), 0.32, 0.27, 0.8, 1, 1, 0.9, 1.3, 3, 0, 0, 1.2); }
  for (let i = 0, n = cnt(56); i < n; i++) { _a.set(rnd() - .5, rnd() * 0.8, rnd() - .5).normalize(); const s = rr(3, 10);
    emberP.emit(x, 0.7, z, _a.x * s, _a.y * s + 2, _a.z * s, rr(1, 2.4), 0.035, 0.01, 1.7, 1, 1, 1, 0.5, -5, 0, 0, 2); }
  for (let i = 0, n = cnt(30); i < n; i++) { _a.set(rnd() - .5, rnd() * 0.5, rnd() - .5).normalize(); const s = rr(3, 9);
    streakP.emit(x, 0.7, z, _a.x * s, _a.y * s + 2, _a.z * s, rr(0.35, 0.8), 0.04, 0.02, 3, 1.2, 0.35, 1, 0.3, -9, 0, 0, 0, 0.02); }
  for (let i = 0, n = cnt(big ? 18 : 22); i < n; i++) { _a.set(rnd() - .5, rnd() * 0.5 + 0.2, rnd() - .5).normalize(); const s = rr(0.8, 3);
    smokeP.emit(x + _a.x * 0.3, 0.6, z + _a.z * 0.3, _a.x * s, _a.y * s + 0.8, _a.z * s, rr(2.2, 3.8), 0.45, 1.8, 0.09, 0.085, 0.08, 0.7, 1.2, 0.5, (rnd() - .5), 0.8, 0.5, 0); }
  glowP.emit(x, 1.0, z - 0.3, 0, 0, 0, 0.2, 1.4, 2.0, 1.6, 0.8, 0.25, 1, 0, 0, 0, 0, 0);
  ringP.emit(x, 0.9, z - 0.2, 0, 0, 0, 0.5, 0.4, 3.2, 1, 1, 1, 1, 0, 0, 0, 0, 0);
  for (let i = 0; i < 4; i++) heatP.emit(x + (rnd() - .5) * 0.5, 0.9 + rnd() * 0.5, z, 0, 1, 0, 1.2, 1.2, 2.2, 1, 1, 1, 1, 0, 0, 0, 0, 0);
  hitCol.setRGB(1, 0.36, 0.08); dummyHit(big ? 0.5 : 0.9, 0, 1, hitCol, 0.0);
  DUMMY.dark = 0; DUMMY.scorch = 1;
}

/* ============================== marco ============================== */
const FX = {
  el: 'fuego', form: 0, t: 0, fc: 0, mode: 'hechizo',
  beginSword() { this.mode = 'espada'; },
  begin(el, form) { this.mode = 'hechizo'; if (typeof swordSnapSheathe === 'function' && SW.built) swordSnapSheathe(); this.el = el; this.form = form; RNG.seed(1000 + ELEMENTOS.findIndex(e => e[0] === el) * 77 + form); if (E[el]) E[el].begin(form); },
  event(n) { if (this.mode === 'espada') SWM.event(n); else if (E[this.el]) E[this.el].event(n); },
  update(dt, ct, casting) {
    this.t += dt; this.fc++;
    if (this.mode === 'espada') SWM.update(dt, ct, casting); else if (E[this.el]) E[this.el].update(dt, ct, casting);
    for (const p of POOLS) p.update(dt, this.t);
    for (const l of LIGHTS) { if (l.i < 0.01 && l.i > -0.01) l.i = 0; }
    if (GRADE.flash > 0) GRADE.flash = Math.max(0, GRADE.flash - dt * 1.2);
    GRADE.exposure = 0.8;
  },
  reset() {
    for (const k in E) E[k].reset && E[k].reset();
    for (const p of POOLS) p.clear();
    for (const d of DECALS) d.hide();
    volA.hide(); volB.hide();
    for (const l of LIGHTS) l.i = 0;
    GRADE.flash = 0; this.t = 0; this.fc = 0; if (typeof SWM !== 'undefined') SWM.reset();
    if (E[this.el]) E[this.el].reset && E[this.el].reset();
  },
  busy() { if (this.mode === 'espada') return SWM.busy(); return !!(E[this.el] && E[this.el].busy()) || POOLS.some(p => p.n > 0 && p !== heatP && p !== ringP); },
  stats() { const o = {}; let tot = 0; for (const p of POOLS) { o[p.mode] = p.n; tot += p.n; } o.total = tot; return o; },
  sync() { fxSyncUniforms(); nDist = heatP.n + ringP.n; },
  quality() { for (const p of POOLS) p.clear(); },
  lightInfo() { return LIGHTS.map(l => ({ p: l.p.toArray(), i: l.i })); },
};
