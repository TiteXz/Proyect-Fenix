/* Rayo, hielo, tierra, aire, luz y sombra. */
const vn3 = (x, y, z) => { const h = (a, b, c) => { let n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); };
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(ix, iy, iz), h(ix + 1, iy, iz), sx), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), sx), sy), l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), sx), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), sx), sy), sz); };
const _tq = new Q(), _tq2 = new Q(), _v1 = new V(), _v2 = new V();
function randQuat(out) { return out.set(rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5).normalize(); }

/* ============================== RAYO ============================== */
const bolts = new Ribbons(900, 'bolt', 6);
const NL = 60, LP = 65;
const LNs = { pts: new Float32Array(NL * LP * 3), n: new Int32Array(NL), w: new Float32Array(NL), k: new Float32Array(NL), t0: new Float32Array(NL), life: new Float32Array(NL), seed: new Float32Array(NL), cnt: 0 };
function addLine(ax, ay, az, bx, by, bz, levels, disp, w, k, life, delay) {
  if (LNs.cnt >= NL) return -1; const i = LNs.cnt++, n = 1 << levels;
  const off = i * LP * 3; const buf = LNs.pts.subarray(off, off + (n + 1) * 3);
  jag(buf, n, ax, ay, az, bx, by, bz, disp); LNs.n[i] = n + 1; LNs.w[i] = w; LNs.k[i] = k; LNs.life[i] = life; LNs.t0[i] = FX.t + delay; LNs.seed[i] = rnd() * 100; return i;
}
function branchesFrom(i, count, len, w, k, life, delay, downBias) {
  const off = i * LP * 3, n = LNs.n[i];
  for (let c = 0; c < count; c++) {
    const j = 4 + Math.floor(rnd() * (n - 8)), o = off + j * 3, x = LNs.pts[o], y = LNs.pts[o + 1], z = LNs.pts[o + 2];
    _v1.set(rnd() - .5, -rnd() * downBias, rnd() - .5).normalize().multiplyScalar(len * rr(0.5, 1.2));
    const b = addLine(x, y, z, x + _v1.x, Math.max(0.05, y + _v1.y), z + _v1.z, 3, len * 0.12, w, k, life * rr(0.6, 1), delay);
    if (b >= 0 && rnd() < 0.4) branchesFrom(b, 1, len * 0.5, w * 0.6, k * 0.7, life, delay, downBias);
  }
}
function lightningUpdate() {
  bolts.begin();
  for (let i = 0; i < LNs.cnt;) {
    const age = FX.t - LNs.t0[i], life = LNs.life[i];
    if (age > life) { // eliminar: copiar el último
      const j = --LNs.cnt; if (i !== j) { LNs.pts.copyWithin(i * LP * 3, j * LP * 3, (j * LP + LNs.n[j]) * 3); LNs.n[i] = LNs.n[j]; LNs.w[i] = LNs.w[j]; LNs.k[i] = LNs.k[j]; LNs.t0[i] = LNs.t0[j]; LNs.life[i] = LNs.life[j]; LNs.seed[i] = LNs.seed[j]; }
      continue;
    }
    if (age >= 0) {
      const u = age / life, env = Math.pow(1 - u, 1.4) * (0.65 + 0.35 * Math.sin(FX.t * 130 + LNs.seed[i])), w = LNs.w[i], k = LNs.k[i] * env, o = i * LP * 3, n = LNs.n[i];
      for (let s = 0; s < n - 1; s++) { const a = o + s * 3; bolts.seg(LNs.pts[a], LNs.pts[a + 1], LNs.pts[a + 2], LNs.pts[a + 3], LNs.pts[a + 4], LNs.pts[a + 5], w, w, k, s / n); }
    }
    i++;
  }
  bolts.commit();
}
const R = { hits: [], t: 0, on: false, storm: 0, nextArc: 0, ionT: -1, chain: false };
function rayoHit(strength, x, y, z, big) {
  const n = cnt(big ? 26 : 12);
  for (let i = 0; i < n; i++) { _v1.set(rnd() - .5, rnd() * 0.9, rnd() - .5).normalize(); const s = rr(2, big ? 9 : 6);
    streakP.emit(x, y, z, _v1.x * s, _v1.y * s + 1, _v1.z * s, rr(0.25, 0.6), 0.03, 0.015, 0.9, 1.3, 3.2, 1, 0.5, -9, 0, 0, 0, 0.025); }
  glowP.emit(x, y, z, 0, 0, 0, 0.25, big ? 1.0 : 0.6, big ? 1.5 : 0.9, 0.5, 0.8, 1.6, 1, 0, 0, 0, 0, 0);
  starP.emit(x, y, z, 0, 0, 0, 0.22, big ? 1.4 : 0.8, big ? 1.8 : 1.0, 0.5, 0.8, 1.7, 1, 0, 0, 0, 0, 0);
  if (big) for (let i = 0; i < cnt(4); i++) smokeP.emit(x + (rnd() - .5) * 0.5, 0.2, z + (rnd() - .5) * 0.5, (rnd() - .5) * 0.4, 0.7, 0, rr(1.5, 2.5), 0.2, 0.7, 0.45, 0.45, 0.5, 0.25, 0.5, 0.3, 0.3, 0.1, 0.3, 0);
}
E.rayo = {
  begin(form) { R.hits.length = 0; R.t = 0; R.on = false; R.nextArc = 0; R.ionT = -1; R.chain = form === 1; R.storm = 0; LNs.cnt = 0; },
  reset() { LNs.cnt = 0; bolts.begin(); bolts.commit(); sun.intensity = 1.6; hemi.intensity = 0.65; R.ionT = -1; R.on = false; R.storm = 0; },
  event(n) {
    if (n !== 'suelta') return; anchors(); R.on = true; R.t = 0;
    const hand = ANCH.pr;
    if (!R.chain) {
      for (const d of [0, 0.14, 0.27, 0.46]) {
        if (d > 0.3 && rnd() < 0.3) continue;
        R.hits.push(d);
        const tx = rr(-0.15, 0.15), top = [tx + rr(-1.2, 1.2), 17, TGT.z + rr(-2.2, -0.4)];
        const m = addLine(top[0], top[1], top[2], tx * 0.3, 1.88, TGT.z, 6, 1.5, 0.22, 1.5, 0.16 + (d === 0 ? 0.08 : 0), d);
        addLine(tx * 0.3, 1.88, TGT.z, rr(-0.2, 0.2), 0.05, TGT.z + rr(-0.2, 0.2), 3, 0.15, 0.1, 1.4, 0.16, d);
        if (m >= 0) branchesFrom(m, 7, 4.5, 0.06, 0.8, 0.14, d, 0.7);
      }
    } else {
      const nodes = [[0, 1.3, TGT.z], [-2.3, 0.9, TGT.z - 1.1], [2.2, 0.95, TGT.z + 1.2]];
      for (const d of [0, 0.09, 0.19, 0.32]) {
        R.hits.push(d);
        const m = addLine(hand.x, hand.y, hand.z, nodes[0][0], nodes[0][1], nodes[0][2], 6, 0.55, 0.1, 1.5, 0.12, d);
        if (m >= 0) branchesFrom(m, 4, 1.6, 0.045, 0.8, 0.1, d, 0.2);
        const c1 = addLine(nodes[0][0], nodes[0][1], nodes[0][2], nodes[1][0], nodes[1][1], nodes[1][2], 5, 0.5, 0.075, 1.3, 0.11, d + 0.03);
        const c2 = addLine(nodes[0][0], nodes[0][1], nodes[0][2], nodes[2][0], nodes[2][1], nodes[2][2], 5, 0.5, 0.075, 1.3, 0.11, d + 0.045);
        if (c1 >= 0) branchesFrom(c1, 2, 1.2, 0.035, 0.7, 0.09, d + 0.03, 0.4); if (c2 >= 0) branchesFrom(c2, 2, 1.2, 0.035, 0.7, 0.09, d + 0.045, 0.4);
      }
    }
  },
  update(dt, ct, casting) {
    const t = FX.t; anchors();
    if (casting && ct > 0.1 && ct < (R.on ? 0.0 : 1.0) + 0.001 && !R.on) {   // llamada: arcos en la mano alzada y puño tenso
      R.storm = clamp01((ct - 0.2) / 0.6);
      if ((FX.fc % 3) === 0) {
        const h = ANCH.pr;
        for (let i = 0, n = cnt(3); i < n; i++) { _v1.set(rnd() - .5, rnd() - .2, rnd() - .5).normalize().multiplyScalar(rr(0.15, 0.5)); addLine(h.x, h.y + 0.05, h.z, h.x + _v1.x, h.y + _v1.y, h.z + _v1.z, 2, 0.06, 0.014, 1.2, 0.07, 0); }
        const l = ANCH.pl; _v1.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(rr(0.08, 0.2)); addLine(l.x, l.y, l.z, l.x + _v1.x, l.y + _v1.y, l.z + _v1.z, 2, 0.03, 0.01, 0.8, 0.07, 0);
      }
      if (ct > 0.45 && (FX.fc % 22) === 0) { const h = ANCH.pr; addLine(h.x, h.y + 0.1, h.z, h.x + rr(-0.3, 0.3), 16, h.z + rr(-1, 0), 6, 1.2, 0.07, 0.55, 0.12, 0); }
      glowP.n < 400 && glowP.emit(ANCH.pr.x, ANCH.pr.y + 0.05, ANCH.pr.z, 0, 0, 0, 0.09, 0.22 * R.storm + 0.05, 0.3 * R.storm + 0.06, 0.5, 0.8, 2, 0.8, 0, 0, 0, 0, 0);
      setLightRGB(0, ANCH.pr.x, ANCH.pr.y + 0.3, ANCH.pr.z, 0.5, 0.65, 1, (4 + 8 * R.storm) * (0.6 + 0.4 * Math.sin(t * 90)));
      sun.intensity = 1.6 * (1 - 0.3 * R.storm); hemi.intensity = 0.65 * (1 - 0.25 * R.storm);
    }
    if (R.on) {
      R.t += dt;
      while (R.hits.length && R.t >= R.hits[0]) {
        R.hits.shift();
        const big = !R.chain;
        if (big) { rayoHit(1, 0, 1.9, TGT.z, true); rayoHit(0.5, 0, 0.1, TGT.z, true); } else { rayoHit(1, 0, 1.3, TGT.z, false); rayoHit(0.5, -2.3, 0.9, TGT.z - 1.1, false); rayoHit(0.5, 2.2, 0.95, TGT.z + 1.2, false); }
        GRADE.flash = Math.max(GRADE.flash, big ? 0.1 : 0.06); R.flash = 1;
        hitCol.setRGB(0.5, 0.7, 1); dummyHit(big ? 0.55 : 0.35, rr(-0.5, 0.5), 1, hitCol, 0);
        if (R.ionT < 0) R.ionT = 0;
      }
      const f = Math.max(0, 1 - (R.t - (R.hits.length ? 0 : 0)) / 0.5);
      const pk = Math.max(0, Math.exp(-((R.t % 0.13) * 22))) * (R.t < 0.7 ? 1 : 0);
      setLightRGB(0, 0, 3.2, TGT.z - 0.8, 0.55, 0.7, 1, (R.chain ? 30 : 45) * (pk * 0.7 + 0.4 * f));
      setLightRGB(1, R.chain ? ANCH.pr.x : 0, R.chain ? ANCH.pr.y : 8, R.chain ? ANCH.pr.z : TGT.z - 2, 0.55, 0.7, 1, (R.chain ? 20 : 22) * f * f);
      sun.intensity = 1.6 * (1 - 0.3 * R.storm * Math.max(0, 1 - R.t / 0.6)); hemi.intensity = 0.65 * (1 - 0.25 * R.storm * Math.max(0, 1 - R.t / 0.6));
      if (R.t > 0.35 && R.t < 1.3 && (FX.fc % 4) === 0 && rnd() < 0.7) { const a = rnd() * 6.283, r = rr(0.2, 1.2), x = Math.cos(a) * r, z = TGT.z + Math.sin(a) * r; _v1.set(x * 0.3, 0.45, z - TGT.z).normalize(); addLine(x * 0.5, 0.02, TGT.z + (z - TGT.z) * 0.5, x, 0.03 + rnd() * 0.3, z, 2, 0.12, 0.012, 0.9, 0.08, 0); }
    }
    if (R.ionT >= 0) {
      R.ionT += dt; const u = R.ionT;
      if (R.chain) { dIon.set(0, 0, 0, TGT.z, 1.6, 1, smooth01(u / 0.1) * clamp01(1 - (u - 6) / 3), Math.max(0, 1 - u / 2.2), u); }
      else dIon.set(0, 0, 0, TGT.z, 2.2, 1, smooth01(u / 0.1) * clamp01(1 - (u - 6) / 3), Math.max(0, 1 - u / 2.6), u);
    }
    lightningUpdate();
  },
  busy: () => R.on && R.t < 2.4 || (R.ionT >= 0 && R.ionT < 3),
};

/* ============================== HIELO ============================== */
function crystalGeo() {
  const pos = [], n = 6, ring = (y, r, ph) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832 + ph, rr2 = r * (0.9 + 0.2 * vn3(i * 3.1, y * 5, ph * 9)); return [Math.cos(a) * rr2, y, Math.sin(a) * rr2]; });
  const r0 = ring(0, 0.5, 0.2), r1 = ring(0.62, 0.46, 0.3), r2 = ring(0.82, 0.26, 0.5), ap = [0.04, 1, -0.03];
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(r0[i], r0[j], r1[j], r1[i]); quad(r1[i], r1[j], r2[j], r2[i]); pos.push(...r2[i], ...r2[j], ...ap); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); return g;
}
const iceMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({ uGlow: { value: 1 } }, FXU),
  vertexShader: `varying vec3 vWp; varying vec3 vN; varying vec3 vO; varying vec3 vTint;
    void main(){ mat4 M = modelMatrix;
      #ifdef USE_INSTANCING
        M = modelMatrix * instanceMatrix;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #else
        vTint = vec3(1.);
      #endif
      vec4 w = M * vec4(position, 1.); vWp = w.xyz; vN = normalize(mat3(M) * normal); vO = position; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uGlow, uTime; uniform vec3 uSunW; uniform vec3 uFxPosW[2]; uniform vec3 uFxColW[2]; varying vec3 vWp; varying vec3 vN; varying vec3 vO; varying vec3 vTint; ${GLSL_NOISE}
    void main(){
      vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(cameraPosition - vWp); float nv = clamp(dot(N, V), 0., 1.); float fr = pow(1. - nv, 3.);
      vec3 R = reflect(-V, N); vec3 sky = R.y > 0. ? mix(vec3(.78,.88,1.), vec3(.3,.5,.95), clamp(R.y*1.4, 0., 1.)) : vec3(.5,.42,.32);
      float spec = pow(max(dot(R, uSunW), 0.), 70.) * 6.; float vein = vn(vO*7. + 3.) * .6 + vn(vO*17.) * .4;
      float thick = 1. - nv; vec3 deep = vec3(.05,.24,.5) * vTint, shallow = vec3(.62,.88,1.) * vTint;
      vec3 body = mix(shallow, deep, clamp(thick*.9 + vein*.35 - .1, 0., 1.));
      float core = (1. - vO.y) * .5 + .1; body += vec3(.08,.35,.9) * core * uGlow * (.6 + vein);
      float sunL = max(dot(N, uSunW), 0.) * .6 + .35; vec3 col = body * sunL + sky * fr * .95 + vec3(1.,.97,.92) * spec;
      col += vec3(.7,.9,1.) * pow(vn(vO*40. + uTime*.2), 18.) * 3.;
      for (int i = 0; i < 2; i++) { vec3 L = uFxPosW[i] - vWp; float d2 = dot(L, L); col += uFxColW[i] * body * max(dot(N, normalize(L)), 0.) * 2. / (1. + d2*.12); }
      col += vec3(.6,.85,1.) * pow(fr, 2.) * .5;
      gl_FragColor = vec4(col, 1.); }`,
});
const iceGeo = crystalGeo();
const crystals = new Bodies(iceGeo, iceMat, 70, false), shards = new Bodies(iceGeo, iceMat, 110, false);
const iceProj = new THREE.Mesh(iceGeo, iceMat); iceProj.visible = false; iceProj.frustumCulled = false; scene.add(iceProj);
const I = { rel: false, p: new V(), v: new V(), t: 0, imp: -1, wave: -1, ct: 0 };
function spawnCrystal(x, z, h, w, delay, tilt, ang) {
  randQuat(_tq); _tq.setFromAxisAngle(_v1.set(Math.cos(ang), 0, Math.sin(ang)), tilt); _tq2.setFromAxisAngle(UP, rnd() * 6.28); _tq.multiply(_tq2);
  const k = rr(0.85, 1.1);
  return crystals.spawn(x, -0.03, z, 0, 0, 0, _tq.x, _tq.y, _tq.z, _tq.w, 0, 0, 0, w, h, w, delay, 6.5, 0.32, 0, 0, 0, 0.7, 0.9 * k, 0.95 * k, 1.0 * k);
}
function iceBurst(x, y, z, n, sp) {
  for (let i = 0; i < n; i++) {
    _v1.set(rnd() - .5, rnd() * 0.8 + 0.1, rnd() - .5).normalize(); const s = rr(2, sp); randQuat(_tq); const w = rr(0.03, 0.09), h = w * rr(1.5, 3.2);
    shards.spawn(x, y, z, _v1.x * s, _v1.y * s + 1.5, _v1.z * s, _tq.x, _tq.y, _tq.z, _tq.w, rr(-8, 8), rr(-8, 8), rr(-8, 8), w, h, w, 0, rr(2.5, 4), 0, 0.5, 0.32, -9.8, 0.5, 1, 1, 1);
  }
  for (let i = 0, m = cnt(26); i < m; i++) { _v1.set(rnd() - .5, rnd() * 0.6, rnd() - .5).normalize(); const s = rr(1, 5);
    smokeP.emit(x, y, z, _v1.x * s, _v1.y * s, _v1.z * s, rr(0.8, 1.6), 0.06, 0.2, 0.9, 0.95, 1, 0.35, 1.8, -1.2, rr(-1, 1), 0, 0.5, 0); }
  for (let i = 0, m = cnt(30); i < m; i++) { _v1.set(rnd() - .5, rnd() * 0.8, rnd() - .5).normalize(); const s = rr(1, 6); glowP.emit(x, y, z, _v1.x * s, _v1.y * s + 1, _v1.z * s, rr(0.5, 1.2), 0.025, 0.01, 0.7, 1.1, 1.6, 1, 0.8, -4, 0, 0, 0); }
}
function mist(x, z, n, big) {
  for (let i = 0; i < cnt(n); i++) smokeP.emit(x + (rnd() - .5) * 1.0, 0.05 + rnd() * 0.15, z + (rnd() - .5) * 1.0, (rnd() - .5) * 0.5, 0.05 + rnd() * 0.2, (rnd() - .5) * 0.5, rr(2.2, 3.5), 0.3, big ? 1.3 : 0.9, 0.62, 0.78, 0.95, 0.12, 0.6, 0.0, rr(-0.3, 0.3), 0, 0.15, 0);
}
E.hielo = {
  begin(f) { I.rel = false; I.imp = -1; I.wave = -1; iceProj.visible = false; },
  reset() { crystals.clear(); shards.clear(); iceProj.visible = false; I.rel = false; I.imp = -1; I.wave = -1; },
  event(n) {
    if (n !== 'suelta') return; anchors(); I.t = 0;
    if (FX.form === 0) { I.rel = true; I.p.copy(ANCH.pr); dirTo(I.v, I.p, TGT_AIM).multiplyScalar(17); }
    else {
      I.wave = 0;
      const nC = 30;
      for (let i = 0; i < nC; i++) {   // ola de cristales en arco desde el lanzador hacia el objetivo
        const u = i / (nC - 1), z = 1.4 + u * 7.6, x = Math.sin(u * 2.4 - 0.9) * 0.9 * (1 - u * 0.6) + rr(-0.5, 0.5) * (0.4 + u), sz = 0.7 + u * 1.2;
        spawnCrystal(x, z, rr(0.55, 1.0) * sz, rr(0.18, 0.3) * (0.6 + u), (z - 1.2) / 11, rr(0.1, 0.45), Math.atan2(x - 0, 0.01 + rr(-1, 1)));
      }
      for (let i = 0; i < 12; i++) { const a = rnd() * 6.28, r = rr(0.2, 1.2) ; spawnCrystal(Math.cos(a) * r, TGT.z + Math.sin(a) * r, rr(1.0, 2.0), rr(0.22, 0.4), 0.72 + rnd() * 0.1, rr(0.1, 0.5), a); }
    }
  },
  update(dt, ct, casting) {
    const t = FX.t; I.ct += dt;
    if (casting && ct > 0.1 && !I.rel && I.wave < 0 && ct < 0.8) {   // carga: escarcha y destellos en la mano
      anchors(); const h = ANCH.pr; if ((FX.fc & 1) === 0 && glowP.n < 480) glowP.emit(h.x + (rnd() - .5) * 0.2, h.y + (rnd() - .5) * 0.2, h.z + (rnd() - .5) * 0.2, (rnd() - .5) * 0.4, rnd() * 0.5, (rnd() - .5) * 0.4, rr(0.4, 0.8), 0.03, 0.01, 0.7, 1.1, 1.6, 1, 0.8, -0.5, 0, 0, 0);
      smokeP.n < 60 && rnd() < 0.5 * Qc.n && smokeP.emit(h.x, h.y - 0.05, h.z, (rnd() - .5) * 0.5, -0.1, (rnd() - .5) * 0.5, 1.2, 0.05, 0.2, 0.7, 0.85, 1, 0.22, 1, -0.2, 0, 0, 0.3, 0);
      setLightRGB(0, h.x, h.y, h.z + 0.3, 0.5, 0.8, 1, 5 * smooth01(ct / 0.7));
    }
    if (I.rel && I.imp < 0) {   // lanza de hielo
      I.t += dt; I.p.addScaledVector(I.v, dt); const spin = I.t * 14;
      _tq.setFromUnitVectors(UP, _v1.copy(I.v).normalize()); _tq2.setFromAxisAngle(UP, spin); _tq.multiply(_tq2); iceProj.quaternion.copy(_tq);
      iceProj.position.copy(I.p).addScaledVector(_v1, -0.1); iceProj.scale.set(0.2, 0.9, 0.2); iceProj.visible = true; iceProj.position.y -= 0; 
      // el cristal apunta con su base atrás: se coloca su centro en I.p
      iceProj.position.addScaledVector(_v1, -0.35);
      for (let i = 0, n = cnt(4); i < n; i++) { const b = rnd() * dt; smokeP.emit(I.p.x - I.v.x * b + (rnd() - .5) * 0.15, I.p.y - I.v.y * b + (rnd() - .5) * 0.15, I.p.z - I.v.z * b + (rnd() - .5) * 0.15, (rnd() - .5) * 0.6, (rnd() - .5) * 0.6, (rnd() - .5) * 0.6, rr(0.5, 0.9), 0.06, 0.24, 0.95, 0.97, 1, 0.4, 1, -0.3, rr(-1, 1), 0, 0.4, 0); }
      for (let i = 0, n = cnt(3); i < n; i++) glowP.emit(I.p.x + (rnd() - .5) * 0.2, I.p.y + (rnd() - .5) * 0.2, I.p.z + (rnd() - .5) * 0.2, (rnd() - .5) * 0.6, (rnd() - .5) * 0.6 - 0.3, (rnd() - .5) * 0.6, rr(0.4, 1.0), 0.03, 0.008, 0.8, 1.2, 1.8, 1, 1, -1, 0, 0, 0.5);
      if (rnd() < 0.2) mist(I.p.x, I.p.z, 1, false);
      setLightRGB(0, I.p.x, I.p.y, I.p.z, 0.45, 0.75, 1, 9 + 2 * Math.sin(t * 40));
      if (I.p.z >= TGT_AIM.z - 0.4) {
        I.imp = 0; iceProj.visible = false; const x = I.p.x, z = TGT_AIM.z - 0.35;
        iceBurst(x, 1.1, z, 44, 9); mist(0, TGT.z, 12, true);
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + rnd(), r = rr(0.25, 0.7); spawnCrystal(Math.cos(a) * r, TGT.z + Math.sin(a) * r * 0.8, rr(1.0, 2.0), rr(0.22, 0.4), i * 0.02, rr(0.15, 0.55), a); }
        ringP.emit(x, 1.1, z, 0, 0, 0, 0.4, 0.3, 2.2, 1, 1, 1, 0.8, 0, 0, 0, 0, 0);
        glowP.emit(x, 1.1, z, 0, 0, 0, 0.25, 1.4, 1.8, 0.8, 1.4, 2.2, 1, 0, 0, 0, 0, 0); starP.emit(x, 1.1, z, 0, 0, 0, 0.3, 1.1, 1.5, 0.8, 1.2, 1.8, 1, 0, 0, 0, 0, 0);
        hitCol.setRGB(0.35, 0.6, 1); dummyHit(0.75, 0, 1, hitCol, 0.22);
        GRADE.flash = 0.08;
      }
    }
    if (I.imp >= 0) {
      I.imp += dt; const u = I.imp;
      dFrost.set(0, TGT.z, 0, TGT.z, 2.6, smooth01(u / 0.7) * 1.1, smooth01(u / 0.2) * clamp01(1 - (u - 7) / 3), 0, u);
      setLightRGB(0, 0, 1.6, TGT.z - 1.2, 0.5, 0.78, 1, 14 * Math.max(0, 1 - u / 0.5) + 6 * clamp01(1 - u / 5) * (0.8 + 0.2 * Math.sin(u * 7)));
      if (u < 2 && rnd() < 0.25) mist(0, TGT.z, 1, true);
      if (u > 3.5) DUMMY.holdK = 0.22 * clamp01(1 - (u - 3.5) / 2);
    }
    if (I.wave >= 0) {
      I.wave += dt; const u = I.wave, p = clamp01((u * 11 - 1.4) / 7.6);
      dFrost.set(0.2, 1.2, 0, TGT.z + 0.2, 1.7, p * 1.15, smooth01(u / 0.15) * clamp01(1 - (u - 7) / 3), 0, u);
      // brotes: niebla y chispas en las bases según avanza la ola
      const zf = 1.2 + u * 11;
      if (zf < TGT.z + 1 && (FX.fc & 1) === 0) { const x = Math.sin(((zf - 1.4) / 7.6) * 2.4 - 0.9) * 0.9; mist(x, zf, 2, false);
        for (let i = 0, n = cnt(5); i < n; i++) { _v1.set(rnd() - .5, rnd() * 0.8 + 0.2, rnd() - .5).normalize(); const s = rr(1.5, 4); glowP.emit(x, 0.1, zf, _v1.x * s, _v1.y * s + 1, _v1.z * s, rr(0.5, 1.1), 0.03, 0.01, 0.8, 1.2, 1.8, 1, 0.8, -6, 0, 0, 0); } }
      if (!I.hit && zf >= TGT.z - 0.2) { I.hit = true; iceBurst(0, 0.8, TGT.z - 0.3, 26, 6); hitCol.setRGB(0.35, 0.6, 1); dummyHit(0.55, 0, 1, hitCol, 0.2); ringP.emit(0, 0.5, TGT.z - 0.4, 0, 0, 0, 0.4, 0.3, 2, 1, 1, 1, 0.7, 0, 0, 0, 0, 0); }
      setLightRGB(0, 0.3, 1.2, Math.min(zf, TGT.z) - 0.8, 0.5, 0.78, 1, 12 * clamp01(1 - (u - 1.2) / 3) + 3);
      if (u > 4) DUMMY.holdK = 0.2 * clamp01(1 - (u - 4) / 2);
    }
    crystals.update(dt); shards.update(dt);
  },
  busy: () => I.rel && I.imp < 0 || I.imp >= 0 && I.imp < 7.5 || I.wave >= 0 && I.wave < 7.5,
};
const _hb = E.hielo.begin; E.hielo.begin = function (f) { I.hit = false; I.ct = 0; _hb(f); };

/* ============================== TIERRA ============================== */
function rockGeo(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, pl = [];
  _rs = seed * 7919 + 13; for (let i = 0; i < 10; i++) { const n = new V(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); pl.push([n, rr(0.66, 0.9)]); }
  const v = new V(); const saved = _rs;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let r = 1;
    for (const [n, d] of pl) { const dn = v.dot(n); if (dn > 1e-3) r = Math.min(r, d / dn); }
    r *= 1 + (vn3(v.x * 2.3 + seed, v.y * 2.3, v.z * 2.3) - 0.5) * 0.28 + (vn3(v.x * 7 + seed, v.y * 7, v.z * 7) - 0.5) * 0.08;
    p.setXYZ(i, v.x * r, v.y * r * 0.85, v.z * r);
  }
  g.computeVertexNormals(); _rs = saved; return g;
}
const rockTex = new THREE.TextureLoader().load(TEX.roca); rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; rockTex.anisotropy = 4;
const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
rockMat.onBeforeCompile = sh => {
  sh.uniforms.uRock = { value: rockTex };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRock; varying vec3 vOP; varying vec3 vON;')
    .replace('#include <map_fragment>', `vec3 bw = pow(abs(normalize(vON)), vec3(4.)); bw /= (bw.x + bw.y + bw.z);
      vec3 tx = texture2D(uRock, vOP.yz*.7).rgb*bw.x + texture2D(uRock, vOP.xz*.7 + .37).rgb*bw.y + texture2D(uRock, vOP.xy*.7 + .71).rgb*bw.z;
      vec3 rc = pow(tx, vec3(2.2)); rc = mix(vec3(dot(rc, vec3(.3,.59,.11))), rc, .5); diffuseColor.rgb *= rc * 1.7;`);
};
const rockBig = new Bodies(rockGeo(1, 3), rockMat, 26, true), rockSmall = new Bodies(rockGeo(5, 2), rockMat, 130, false);
const T = { t: 0, on: false, list: [], ci: 0, spawnT: [], crack: 0, hit: false };
function dust(x, z, n, big) {
  for (let i = 0; i < cnt(n); i++) { const a = rnd() * 6.28, s = rr(0.5, big ? 3 : 2); smokeP.emit(x + Math.cos(a) * 0.2, 0.1, z + Math.sin(a) * 0.2, Math.cos(a) * s, rr(0.5, 1.8), Math.sin(a) * s, rr(1.2, 2.2), 0.2, big ? 1.2 : 0.8, 0.62, 0.5, 0.36, 0.28, 1.5, 0.3, rr(-0.5, 0.5), 0, 0.3, 0); }
}
function chips(x, z, n, sp) {
  for (let i = 0; i < n; i++) { _v1.set(rnd() - .5, rnd() * 1.2 + 0.2, rnd() - .5).normalize(); const s = rr(2, sp); randQuat(_tq); const sz = rr(0.025, 0.09), k = rr(0.7, 1.1);
    rockSmall.spawn(x, 0.05, z, _v1.x * s, _v1.y * s + 2, _v1.z * s, _tq.x, _tq.y, _tq.z, _tq.w, rr(-9, 9), rr(-9, 9), rr(-9, 9), sz, sz * rr(0.6, 1), sz, 0, rr(3, 5), 0, 0.5, 0.35, -16, 0.6, 0.55 * k, 0.5 * k, 0.45 * k); }
}
function spawnRock(x, z, size, delay, vx, vy, vz, spin) {
  randQuat(_tq); const k = rr(0.75, 1.15);
  rockBig.spawn(x, -size * 0.8, z, vx, vy, vz, _tq.x, _tq.y, _tq.z, _tq.w, rr(-spin, spin), rr(-spin, spin), rr(-spin, spin), size * rr(0.85, 1.15), size * rr(0.8, 1.1), size * rr(0.85, 1.15), delay, 7, 0, 0.55, 0.3, -17, 0.8, 0.8 * k, 0.78 * k, 0.76 * k);
  T.spawnT.push(delay, x, z, size);
}
E.tierra = {
  begin() { T.t = 0; T.on = false; T.spawnT.length = 0; T.hit = false; T.crack = 0; },
  reset() { rockBig.clear(); rockSmall.clear(); T.on = false; T.spawnT.length = 0; },
  event(n) {
    if (n !== 'suelta') return; T.on = true; T.t = 0; T.spawnT.length = 0;
    if (FX.form === 0) {
      for (let i = 0; i < 10; i++) { const u = i / 9, z = 1.7 + u * 6.7, x = (i % 2 ? 0.45 : -0.45) * (1 - u * 0.5) + rr(-0.2, 0.2), sz = (0.42 + 0.6 * u) * rr(0.9, 1.15); const dl = (z - 1.5) / 10;
        spawnRock(x, z, sz, dl, rr(-0.5, 0.5), rr(4.5, 6.8) * (0.6 + 0.6 * u), rr(1.5, 3.2), 3.5); }
      spawnRock(0, TGT.z - 0.7, 1.3, 0.72, 0, 8.2, 1.2, 1.5);
    } else {
      spawnRock(0, TGT.z, 1.0, 0.0, 0, 9, 0, 1.2);
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + rnd() * 0.3, r = 1.4; spawnRock(Math.cos(a) * r, TGT.z + Math.sin(a) * r, rr(0.4, 0.55), 0.06 + rnd() * 0.04, Math.cos(a) * 2, rr(5.5, 7.5), Math.sin(a) * 2, 3.5); }
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + rnd() * 0.3, r = rr(2.3, 2.8); spawnRock(Math.cos(a) * r, TGT.z + Math.sin(a) * r, rr(0.28, 0.4), 0.16 + rnd() * 0.06, Math.cos(a) * 2.5, rr(4, 6), Math.sin(a) * 2.5, 4); }
    }
  },
  update(dt, ct, casting) {
    if (casting && ct > 0.9 && ct < 1.1 && FX.form >= 0 && !T.on) {}
    if (casting && ct > 0.8 && !T.on) {   // golpe: sacudida de polvo en la mano antes de soltar
      anchors(); const h = ANCH.pr; if (h.y < 0.5 && rnd() < 0.5) dust(h.x, h.z, 1, false);
    }
    if (T.on) {
      T.t += dt;
      while (T.spawnT.length && T.t >= T.spawnT[0]) {   // brote: polvo y esquirlas
        const x = T.spawnT[1], z = T.spawnT[2], s = T.spawnT[3]; T.spawnT.splice(0, 4);
        dust(x, z, 2 + Math.floor(s * 4), s > 0.6); chips(x, z, 3 + Math.floor(s * 10), 6);
        ringP.n < 14 && s > 0.6 && ringP.emit(x, 0.1, z, 0, 0, 0, 0.35, 0.2, 1.8, 1, 1, 1, 0.5, 0, 0, 0, 0, 0);
      }
      if (FX.form === 0) {
        const p = clamp01((T.t * 10 - 0.2) / 7.4); dCrack.set(0, 1.4, 0, TGT.z, 1.5, p * 1.1, smooth01(T.t / 0.2) * clamp01(1 - (T.t - 8) / 3), 0, T.t);
        if (!T.hit && T.t > 0.72) { T.hit = true; hitCol.setRGB(0.3, 0.2, 0.1); dummyHit(0.9, 0, 1, hitCol, 0); }
      } else {
        dCrack.set(0, TGT.z, 0, TGT.z + 0.01, 3.3, smooth01(T.t / 0.5), smooth01(T.t / 0.15) * clamp01(1 - (T.t - 8) / 3), 0, T.t);
        if (!T.hit && T.t > 0.05) { T.hit = true; hitCol.setRGB(0.3, 0.2, 0.1); dummyHit(0.8, 0, 1, hitCol, 0); }
      }
      setLightRGB(0, 0, 1.2, TGT.z - 1, 1, 0.85, 0.6, 3 * clamp01(1 - T.t / 1.5));
    }
    rockBig.update(dt); rockSmall.update(dt);
  },
  busy: () => T.on && T.t < 7.5,
};

/* ============================== AIRE ============================== */
const funnelMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({ uAlpha: { value: 1 } }, FXU),
  vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vWp; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float uTime, uAlpha; uniform vec3 uLd; varying vec2 vUv; varying vec3 vN; varying vec3 vWp; ${GLSL_NOISE}
    void main(){ float ang = vUv.x * 6.2832; float y = vUv.y;
      float s = fbm(vec3(cos(ang)*1.6 + y*3. - uTime*5.5, sin(ang)*1.6 - uTime*1.2 + y*2., y*4. - uTime*2.5));
      float band = smoothstep(.3, .75, s) ; float fine = vn(vec3(vUv.x*40. + y*8. - uTime*9., y*30., 3.));
      vec3 V = normalize(cameraPosition - vWp); float nv = abs(dot(normalize(vN), V));
      float a = (band*.8 + fine*.25) * smoothstep(0., .12, y) * smoothstep(1., .55, y) * (.35 + .65*nv) * uAlpha * 1.9;
      vec3 col = mix(vec3(.5,.42,.32), vec3(.9,.84,.74), band*.8 + .2*fine) * (.7 + .5*nv);
      a = clamp(a, 0., .92); gl_FragColor = vec4(col * a, a); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.3, 1, 40, 10, true), funnelMat); funnel.visible = false; funnel.frustumCulled = false; funnel.renderOrder = 2; scene.add(funnel);
const A = { p: new V(), v: new V(), t: 0, on: false, imp: -1, gust: -1, k: 0 };
E.aire = {
  begin() { A.on = false; A.imp = -1; A.gust = -1; funnel.visible = false; A.rings = 0; },
  reset() { funnel.visible = false; A.on = false; A.imp = -1; A.gust = -1; },
  event(n) {
    if (n !== 'suelta') return; anchors(); A.t = 0;
    if (FX.form === 0) { A.on = true; A.p.set(ANCH.mid.x, 0, 1.0); A.k = 0; }
    else { A.gust = 0; A.rings = 0; }
  },
  update(dt, ct, casting) {
    const t = FX.t;
    if (casting && !A.on && A.gust < 0 && ct > 0.12 && ct < 1.05) {   // los brazos dibujan círculos: aire arremolinado alrededor de las manos
      anchors(); const k = clamp01((ct - 0.12) / 0.6);
      for (const h of [ANCH.pl, ANCH.pr]) if ((FX.fc & 1) === 0 && streakP.n < 280) { _v1.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(1.2);
        streakP.emit(h.x + _v1.x * 0.2, h.y + _v1.y * 0.2, h.z + _v1.z * 0.2, _v1.x + (h === ANCH.pl ? 1 : -1) * 0.5, _v1.y, 1.6 + rnd(), rr(0.25, 0.5), 0.05, 0.02, 0.85, 0.92, 1, 0.7 * k, 1.5, 0, 0, 0, 0.1); }
      if (rnd() < 0.5 * k * Qc.n) leafP.emit(ANCH.mid.x + rr(-0.5, 0.5), 0.1, ANCH.mid.z + rr(-0.4, 0.4), rr(-1, 1), rr(1, 2.5), rr(-1, 1), rr(1.2, 2), 0.05, 0.05, 0.35, 0.45, 0.12, 1, 0.3, -2, rr(-8, 8), rnd() * 6, 2);
    }
    if (A.on && A.imp < 0) {   // tornado: avanza por el suelo creciendo
      A.t += dt; A.p.z += 9.5 * dt; A.p.x = Math.sin(A.t * 3) * 0.12; A.k = clamp01(A.t / 0.4);
      const H = 1.0 + 1.8 * A.k, Rt = 0.25 + 0.5 * A.k;
      funnel.visible = true; funnel.position.set(A.p.x, H / 2, A.p.z); funnel.scale.set(Rt, H, Rt); funnel.rotation.y = A.t * 3; funnelMat.uniforms.uAlpha.value = A.k;
      for (const P of [streakP, leafP, smokeP]) { P.cx = A.p.x; P.cy = 0; P.cz = A.p.z; }
      for (let i = 0, n = cnt(7); i < n; i++) { const h = rnd() * H, r = (0.25 + 0.5 * A.k) * (0.25 + 0.75 * h / H) * rr(1.0, 1.6) + 0.05;
        const e = streakP.emit(A.p.x, h, A.p.z, 0, 0, 0, rr(0.35, 0.6), 0.06, 0.04, 0.85, 0.9, 0.95, 0.22 * A.k, 0, 0, 0, 0, 0, 0.03);
        streakP.orbit(e, rnd() * 6.28, rr(9, 14), r, 0, h, rr(0.3, 1.2), 0); }
      for (let i = 0, n = cnt(2); i < n; i++) { const h = rnd() * H * 0.6, r = (0.2 + 0.5 * A.k) * (0.4 + h / H) * rr(1.0, 1.7);
        const e = smokeP.emit(A.p.x, h, A.p.z, 0, 0, 0, rr(0.8, 1.4), 0.18, 0.4, 0.6, 0.5, 0.38, 0.4, 0, 0, 0.5, 0, 0, 0); smokeP.orbit(e, rnd() * 6.28, rr(5, 9), r, rr(0, 0.5), h, rr(0.5, 1.5), 0); }
      if (rnd() < 0.5 * Qc.n) { const h = rnd() * H, e = leafP.emit(A.p.x, h, A.p.z, 0, 0, 0, rr(0.8, 1.5), 0.055, 0.055, 0.34, 0.5, 0.14, 1, 0.3, 0, rr(-6, 6), rnd() * 6, 0); leafP.orbit(e, rnd() * 6.28, rr(5, 9), (0.3 + 0.5 * A.k) * rr(0.8, 1.7), 0, h, rr(0.5, 1.5), 0); }
      for (let i = 0, n = cnt(2); i < n; i++) smokeP.emit(A.p.x + (rnd() - .5) * 0.8, 0.1, A.p.z + (rnd() - .5) * 0.8, (rnd() - .5) * 1.5, rr(0.3, 1), -1.5 - rnd() * 2, rr(1.0, 1.8), 0.2, 0.8, 0.62, 0.5, 0.36, 0.45, 1, 0.2, rr(-1, 1), 0, 0.2, 0);
      if ((FX.fc & 1) === 0) heatP.emit(A.p.x, H * 0.5, A.p.z, 0, 0, 0, 0.3, Rt * 2.4, Rt * 2.8, 1, 1, 1, 0.8, 0, 0, 0, 0, 0);
      if ((FX.fc % 8) === 0) ringP.emit(A.p.x, 0.15, A.p.z, 0, 0, 3, 0.45, 0.4, 1.6, 1, 1, 1, 0.6, 0, 0, 0, 0, 0);
      setLightRGB(0, A.p.x, 1.5, A.p.z - 1, 0.9, 0.95, 1, 2);
      if (A.p.z >= TGT.z - 0.9) {
        A.imp = 0; const z = TGT.z - 0.5;
        for (let i = 0, n = cnt(26); i < n; i++) { const a = rnd() * 6.28, s = rr(2, 6); smokeP.emit(A.p.x + Math.cos(a) * 0.2, 0.2, z + Math.sin(a) * 0.2, Math.cos(a) * s, rr(0.3, 1.8), Math.sin(a) * s, rr(1.4, 2.6), 0.3, 1.4, 0.62, 0.5, 0.36, 0.5, 1.6, 0.3, rr(-1, 1), 0, 0.3, 0); }
        for (let i = 0, n = cnt(18); i < n; i++) { const a = rnd() * 6.28, s = rr(2, 7); leafP.emit(A.p.x, rr(0.2, 1.2), z, Math.cos(a) * s, rr(1, 4), Math.sin(a) * s, rr(1.2, 2.5), 0.055, 0.055, 0.34, 0.5, 0.14, 1, 0.8, -3, rr(-8, 8), rnd() * 6, 0); }
        ringP.emit(0, 0.3, z, 0, 0, 0, 0.5, 0.4, 4, 1, 1, 1, 1, 0, 0, 0, 0, 0); ringP.emit(0, 1.0, z, 0, 0, 0, 0.45, 0.3, 3, 1, 1, 1, 0.8, 0, 0, 0, 0, 0);
        hitCol.setRGB(0.4, 0.4, 0.4); dummyHit(1.5, 0.7, 1, hitCol, 0);
      }
    }
    if (A.imp >= 0) { A.imp += dt; const f = 1 - smooth01(A.imp / 0.6); funnelMat.uniforms.uAlpha.value = f; funnel.scale.multiplyScalar(1 - 0.5 * dt); funnel.position.z += 4 * dt; funnel.visible = f > 0.01; for (const P of [streakP, leafP, smokeP]) P.cz += 4 * dt; }
    if (A.gust >= 0) {   // ráfaga cónica
      A.gust += dt; const u = A.gust;
      if (u < 0.55) {
        for (let i = 0, n = cnt(14); i < n; i++) { const z0 = 0.8 + rnd() * 0.5, spread = 0.2 + z0 * 0.12; const x = rr(-1, 1) * spread, y = rr(0.1, 1.9);
          streakP.emit(x, y, z0, rr(-1, 1) * 1.4, rr(-0.5, 0.5), rr(17, 25), rr(0.45, 0.6), 0.045, 0.045, 0.8, 0.9, 1, 0.9, 0.2, 0, 0, 0, 0.9, 0.06); }
        if (rnd() < 0.5 * Qc.n) leafP.emit(rr(-0.7, 0.7), rr(0.1, 1.2), 1.2, rr(-1, 1), rr(0, 2), rr(12, 20), rr(0.7, 1.2), 0.055, 0.055, 0.34, 0.5, 0.14, 1, 0.1, -3, rr(-8, 8), rnd() * 6, 1.5);
        for (let i = 0, n = cnt(3); i < n; i++) smokeP.emit(rr(-0.8, 0.8), 0.1, 1.0, rr(-0.5, 0.5), rr(0.2, 0.7), rr(13, 20), rr(1.0, 1.8), 0.2, 0.9, 0.62, 0.5, 0.36, 0.4, 1.3, 0.2, rr(-1, 1), 0, 0.3, 0);
      }
      if (A.rings < 3 && u >= A.rings * 0.12) { A.rings++; ringP.emit(0, 1.1, 1.3, 0, 0, 17, 0.5, 0.5, 2.4, 1, 1, 1, 0.9, 0, 0, 0, 0, 0); }
      if (!A.hit && u > 0.45) { A.hit = true; hitCol.setRGB(0.4, 0.4, 0.4); dummyHit(1.3, 0.2, 1, hitCol, 0);
        for (let i = 0, n = cnt(18); i < n; i++) { const a = rnd() * 6.28, s = rr(1, 5); smokeP.emit(0, 0.2, TGT.z - 0.6, Math.cos(a) * s, rr(0.3, 1.5), Math.sin(a) * s, rr(1.2, 2.2), 0.3, 1.2, 0.62, 0.5, 0.36, 0.45, 1.6, 0.3, rr(-1, 1), 0, 0.3, 0); }
        for (let i = 0, n = cnt(14); i < n; i++) { const a = rnd() * 6.28, s = rr(2, 6); leafP.emit(0, rr(0.2, 1.2), TGT.z - 0.6, Math.cos(a) * s, rr(1, 4), Math.sin(a) * s, rr(1.2, 2.5), 0.055, 0.055, 0.34, 0.5, 0.14, 1, 0.8, -3, rr(-8, 8), rnd() * 6, 0); } }
      setLightRGB(0, 0, 1.5, Math.min(1.5 + u * 18, TGT.z) - 1, 0.9, 0.95, 1, 2);
    }
  },
  busy: () => A.on && A.imp < 1.2 || A.gust >= 0 && A.gust < 1.6,
};
const _ab = E.aire.begin; E.aire.begin = function () { A.hit = false; _ab(); };

/* ============================== LUZ ============================== */
const shaftMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({ uInt: { value: 1 }, uBeam: { value: 0 }, uSeed: { value: 0 } }, FXU),
  vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vWp; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float uTime, uInt, uBeam, uSeed; varying vec2 vUv; varying vec3 vN; varying vec3 vWp; ${GLSL_NOISE}
    void main(){ float y = vUv.y; vec3 V = normalize(cameraPosition - vWp); float nv = pow(abs(dot(normalize(vN), V)), 1.3);
      float rays = fbm(vec3(vUv.x * 18., y * (uBeam > .5 ? 3. : .7) - uTime * (uBeam > .5 ? 2.5 : .45), uSeed));
      float streak = smoothstep(.3, .85, rays); float fine = vn(vec3(vUv.x * 60., y * 3. - uTime * 1.2, 4.));
      float fy = uBeam > .5 ? pow(sin(clamp(y, 0., 1.) * 3.1416), .5) : pow(1. - y, 1.5) * smoothstep(0., .02, y);
      float a = (.25 + .85 * streak + .25 * fine) * fy * nv * uInt;
      vec3 col = mix(vec3(1., .78, .42), vec3(1., .96, .85), streak) * 1.5;
      gl_FragColor = vec4(col * a, 0.); }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
});
const shaftGeo = new THREE.CylinderGeometry(1, 1, 1, 36, 1, true);
const shaft = new THREE.Mesh(shaftGeo, shaftMat); const shaftIn = new THREE.Mesh(shaftGeo, shaftMat.clone());
const beam = new THREE.Mesh(shaftGeo, shaftMat.clone());
for (const m of [shaft, shaftIn, beam]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 6; scene.add(m); }
beam.material.uniforms.uBeam.value = 1;
const Lz = { t: 0, on: false, beam: false, p: new V(), q: new Q(), seedK: 0 };
function motes(x, z, k) {
  streakP.cx = glowP.cx = x; glowP.cy = 0; glowP.cz = z;
  for (let i = 0, n = cnt(4 * k); i < n; i++) { const e = glowP.emit(x, 0, z, 0, 0, 0, rr(1.4, 2.4), 0.035, 0.015, 1.2, 0.85, 0.4, 1, 0, 0, 0, 0, 0); glowP.orbit(e, rnd() * 6.28, rr(1.5, 3.5) * (rnd() < 0.5 ? 1 : -1), rr(0.15, 0.85), 0, rr(0, 0.5), rr(1.0, 3.2), 0); }
}
E.luz = {
  begin() { Lz.on = false; Lz.beam = false; Lz.t = 0; shaft.visible = shaftIn.visible = beam.visible = false; },
  reset() { Lz.on = false; shaft.visible = shaftIn.visible = beam.visible = false; },
  event(n) {
    if (n !== 'suelta') return; anchors(); Lz.on = true; Lz.t = 0; Lz.beam = FX.form === 1; Lz.p.copy(ANCH.mid);
    if (Lz.beam) { _v1.copy(TGT_AIM).sub(Lz.p); Lz.len = _v1.length(); _v1.normalize(); Lz.q.setFromUnitVectors(UP, _v1); }
    else { starP.emit(0, 0.5, TGT.z, 0, 0, 0, 0.5, 2.6, 3.4, 1.4, 1.1, 0.6, 1, 0, 0, 0, 0, 0); ringP.emit(0, 0.4, TGT.z, 0, 0, 0, 0.6, 0.3, 3.5, 1, 1, 1, 0.5, 0, 0, 0, 0, 0); }
    hitCol.setRGB(1, 0.85, 0.5); dummyHit(0.3, 0, 1, hitCol, 0.3);
  },
  update(dt, ct, casting) {
    const t = FX.t;
    if (casting && !Lz.on && ct > 0.1) {   // manos juntas: orbe de luz que crece; al abrirlas, motas suben
      anchors(); const k = smooth01((ct - 0.1) / 0.5) * (1 - smooth01((ct - 0.75) / 0.2));
      glowP.cx = ANCH.mid.x; glowP.cy = ANCH.mid.y; glowP.cz = ANCH.mid.z;
      if (glowP.n < 460) glowP.emit(ANCH.mid.x, ANCH.mid.y, ANCH.mid.z, 0, 0, 0, 0.07, 0.07 + 0.2 * k, 0.1 + 0.25 * k, 1.2, 0.95, 0.5, 0.8 * k + 0.05, 0, 0, 0, 0, 0);
      if (rnd() < 0.7 * k * Qc.n) { const e = glowP.emit(ANCH.mid.x, ANCH.mid.y, ANCH.mid.z, 0, 0, 0, rr(0.6, 1.1), 0.025, 0.01, 1.6, 1.2, 0.6, 1, 0, 0, 0, 0, 0); glowP.orbit(e, rnd() * 6.28, rr(4, 8), rr(0.05, 0.25), 0, 0, rr(0.2, 0.9), 0); }
      setLightRGB(1, ANCH.mid.x, ANCH.mid.y + 0.1, ANCH.mid.z + 0.2, 1, 0.85, 0.55, 6 * k);
    }
    if (Lz.on) {
      Lz.t += dt; const u = Lz.t;
      if (!Lz.beam) {
        const grow = 1 - Math.exp(-u * 9), fade = 1 - smooth01((u - 1.9) / 1.0), fl = 0.9 + 0.1 * Math.sin(u * 23), I2 = grow * fade * fl;
        const r = 0.6 * (0.4 + 0.6 * grow) * (0.7 + 0.3 * fade), H = 15;
        shaft.visible = I2 > 0.01; shaft.position.set(0, H / 2, TGT.z); shaft.scale.set(r, H, r); shaft.rotation.y = u * 0.25; shaft.material.uniforms.uInt.value = 0.42 * I2;
        shaftIn.visible = shaft.visible; shaftIn.position.copy(shaft.position); shaftIn.scale.set(r * 0.32, H, r * 0.32); shaftIn.rotation.y = -u * 0.6; shaftIn.material.uniforms.uInt.value = 0.9 * I2; shaftIn.material.uniforms.uSeed.value = 5;
        dRing.set(0, 0, 0, TGT.z, 2.6, smooth01(u / 0.5), 0, I2 * 0.35, u);
        motes(0, TGT.z, fade * Qc.n > 0.1 ? 1 : 0);
        if ((FX.fc % 5) === 0 && heatP.n < 3 && u < 2.4) heatP.emit(0, 1.0, TGT.z, 0, 1, 0, 0.5, 1.2, 1.5, 1, 1, 1, 0.5 * I2, 0, 0, 0, 0, 0);
        setLightRGB(0, 0, 1.8, TGT.z - 1.4, 1, 0.86, 0.55, 12 * I2);
        setLightRGB(1, 0, 6, TGT.z - 0.6, 1, 0.9, 0.65, 6 * I2);
        if (u > 3.2) { shaft.visible = shaftIn.visible = false; }
        if (u < 0.5 && (FX.fc % 3) === 0) glowP.emit(0, 0.2, TGT.z, 0, 0, 0, 0.3, 1.0, 1.4, 1.2, 0.9, 0.5, 0.7 * (1 - u / 0.5), 0, 0, 0, 0, 0);
      } else {
        const I2 = smooth01(u / 0.1) * (1 - smooth01((u - 0.75) / 0.25)) * (0.9 + 0.1 * Math.sin(u * 40)), r = 0.1 * (0.7 + 0.3 * Math.sin(u * 30)) * I2 + 0.015;
        beam.visible = I2 > 0.01; beam.position.copy(Lz.p).addScaledVector(_v1.copy(TGT_AIM).sub(Lz.p), 0.5); beam.quaternion.copy(Lz.q); beam.scale.set(r, Lz.len, r); beam.material.uniforms.uInt.value = 0.45 * I2;
        if (glowP.n < 450) { glowP.emit(Lz.p.x, Lz.p.y, Lz.p.z, 0, 0, 0, 0.06, 0.4, 0.5, 1.6, 1.2, 0.6, 0.8 * I2, 0, 0, 0, 0, 0); glowP.emit(TGT_AIM.x, TGT_AIM.y, TGT_AIM.z - 0.3, 0, 0, 0, 0.06, 0.6, 0.8, 1.6, 1.2, 0.6, 0.8 * I2, 0, 0, 0, 0, 0); }
        if (rnd() < 0.8 * Qc.n) { _v1.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(rr(1, 3)); glowP.emit(TGT_AIM.x, TGT_AIM.y, TGT_AIM.z - 0.3, _v1.x, _v1.y, _v1.z, rr(0.4, 0.9), 0.03, 0.01, 1.7, 1.2, 0.55, 1, 1, 0, 0, 0, 0); }
        if (u < 0.1) starP.emit(Lz.p.x, Lz.p.y, Lz.p.z, 0, 0, 0, 0.5, 1.4, 1.8, 1.4, 1.1, 0.6, 1, 0, 0, 0, 0, 0);
        if (u < 0.15 && !Lz.hit) { Lz.hit = true; starP.emit(TGT_AIM.x, TGT_AIM.y, TGT_AIM.z - 0.3, 0, 0, 0, 0.6, 1.6, 2.2, 1.4, 1.1, 0.6, 1, 0, 0, 0, 0, 0); }
        setLightRGB(0, Lz.p.x, Lz.p.y, Lz.p.z + 0.8, 1, 0.86, 0.55, 14 * I2); setLightRGB(1, 0, 1.4, TGT.z - 1, 1, 0.86, 0.55, 22 * I2);
        if (u > 1.1) beam.visible = false;
      }
    }
  },
  busy: () => Lz.on && Lz.t < (Lz.beam ? 1.3 : 3.4),
};
const _lb = E.luz.begin; E.luz.begin = function () { Lz.hit = false; _lb(); };

/* ============================== SOMBRA ============================== */
const tendrils = new Ribbons(420, 'shadow', 4);
const NT = 9, TN = 28;
const S2 = { t: 0, on: false, ph: [], orb: new V(), v: new V(), imp: -1, pull: 0, rel: false };
for (let i = 0; i < NT; i++) S2.ph.push(rnd() * 6.28);
function tendrilPath(i, head, t, ox, oy, oz, out) {   // zarcillo i desde el origen hasta el objetivo, crece hasta head (0..1) y rodea el poste
  const a = S2.ph[i], side = (i - 4) * 0.5 + Math.sin(i * 7.3) * 0.3;
  const hx = rr0(i, 0.5) * 0.35, tz = TGT.z;
  for (let k = 0; k < TN; k++) {
    const s = k / (TN - 1) * head, w = Math.sin(s * 9 + a + t * 3.2) * 0.4 * (1 - s) * (0.3 + s) + Math.sin(s * 17 + a * 2 + t * 5) * 0.05;
    let x = ox + (hx - ox) * s + side * Math.sin(s * Math.PI) * 0.9 + w, z = oz + (tz - 0.55 - oz) * s, y = oy + (1.2 - oy) * s + Math.sin(s * Math.PI) * 0.55 + Math.abs(w) * 0.4;
    if (s > 0.82) {   // enrolla el poste en hélice
      const h = (s - 0.82) / 0.18, ang = a + h * 7 + t * 2, rad = 0.3 - 0.06 * h; x = Math.cos(ang) * rad; z = tz + Math.sin(ang) * rad; y = 0.15 + h * (0.4 + (i % 5) * 0.28);
    }
    if (s <= 0.05 && oy > 0.3) { /* sale de la mano */ }
    out[k * 3] = x; out[k * 3 + 1] = Math.max(0.04, y); out[k * 3 + 2] = z;
  }
}
const rr0 = (i, a) => Math.sin(i * 12.9898) * a;
const _tp = new Float32Array(TN * 3);
function darkSmoke(x, y, z, n, sp) { for (let i = 0; i < cnt(n); i++) smokeP.emit(x + (rnd() - .5) * 0.3, y, z + (rnd() - .5) * 0.3, (rnd() - .5) * sp, rr(0.3, 1.2), (rnd() - .5) * sp, rr(1.4, 2.6), 0.15, 0.5, 0.035, 0.02, 0.06, 0.45, 0.8, 0.4, rr(-1, 1), 0, 0.4, 0); }
E.sombra = {
  begin() { S2.on = false; S2.imp = -1; S2.pull = 0; S2.rel = false; tendrils.begin(); tendrils.commit(); DUMMY.dark = 0; },
  reset() { S2.on = false; S2.imp = -1; tendrils.begin(); tendrils.commit(); DUMMY.dark = 0; },
  event(n) {
    if (n !== 'suelta') return; anchors(); S2.on = true; S2.t = 0; S2.rel = true; S2.orb.copy(ANCH.pr); S2.o0 = ANCH.pr.clone ? ANCH.pr.clone() : new V().copy(ANCH.pr);
    if (FX.form === 1) { dirTo(S2.v, S2.orb, TGT_AIM).multiplyScalar(12); }
  },
  update(dt, ct, casting) {
    const t = FX.t;
    if (casting && !S2.on && ct > 0.1) {   // la mano en garra absorbe: motas violetas hacia la palma
      anchors(); const k = smooth01((ct - 0.1) / 0.6), h = ANCH.pr; glowP.cx = h.x; glowP.cy = h.y; glowP.cz = h.z;
      if (rnd() < 0.8 * k * Qc.n) { const e = glowP.emit(h.x, h.y, h.z, 0, 0, 0, rr(0.35, 0.7), 0.03, 0.01, 0.5, 0.12, 1.2, 1, 0, 0, 0, 0, 0); glowP.orbit(e, rnd() * 6.28, rr(3, 6), rr(0.4, 0.8), -0.9, rr(-0.3, 0.3), 0, 0); }
      if (rnd() < 0.3 * k * Qc.n) smokeP.emit(h.x, h.y, h.z, (rnd() - .5) * 0.3, 0.2, (rnd() - .5) * 0.3, 1.2, 0.08, 0.3, 0.03, 0.02, 0.05, 0.6, 0.3, 0.3, 0, 0, 0.2, 0);
      setLightRGB(1, h.x, h.y, h.z + 0.3, 0.6, 0.2, 1, 2.5 * k); sun.intensity = 1.6 * (1 - 0.3 * k); hemi.intensity = 0.65 * (1 - 0.3 * k);
    }
    if (S2.on) {
      S2.t += dt; const u = S2.t;
      if (FX.form === 0) {   // zarcillos: crecen del lanzador al objetivo, lo rodean y tiran de él
        const retract = smooth01((u - 1.25) / 0.45);
        tendrils.begin();
        for (let i = 0; i < NT; i++) {
          const ox = S2.o0.x + (i % 3 - 1) * 0.15, oz = S2.o0.z + 0.15 + (i % 2) * 0.1, oy = Math.max(0.1, S2.o0.y - 0.1 + (i % 4) * 0.05);
          const hd = smooth01((u - i * 0.035) / 0.5), len = hd;
          tendrilPath(i, len, t, ox, oy, oz, _tp);
          const nk = Math.max(2, Math.floor(TN * (1 - retract * 0.0)));
          const base = (1 - retract); if (base <= 0.01) continue;
          for (let k = 0; k < TN - 1; k++) { const w0 = (0.05 - 0.04 * (k / TN)) * base, w1 = (0.05 - 0.04 * ((k + 1) / TN)) * base;
            if (k / (TN - 1) > len + 0.001) break; tendrils.seg(_tp[k * 3], _tp[k * 3 + 1], _tp[k * 3 + 2], _tp[k * 3 + 3], _tp[k * 3 + 4], _tp[k * 3 + 5], w0, w1, 1, k / TN); }
          if (hd > 0.3 && hd < 1 && rnd() < 0.4 * Qc.n) { const kk = Math.min(TN - 1, Math.floor(len * (TN - 1))); darkSmoke(_tp[kk * 3], _tp[kk * 3 + 1], _tp[kk * 3 + 2], 1, 0.4); }
        }
        tendrils.commit();
        if (u > 0.5 && S2.imp < 0) { S2.imp = 0; hitCol.setRGB(0.3, 0.05, 0.6); dummyHit(0.4, 0, -1, hitCol, 0.06); }
        if (u > 1.25 && u < 1.7) { DUMMY.vz = Math.min(DUMMY.vz, 0); DUMMY.az = Math.max(-0.2, DUMMY.az - dt * 0.9); }   // tiran del muñeco hacia el lanzador
        if (u > 0.5 && u < 1.8 && (FX.fc & 1) === 0) { glowP.cx = 0; glowP.cy = 0; glowP.cz = TGT.z; const e = glowP.emit(0, 0, TGT.z, 0, 0, 0, rr(0.5, 1.0), 0.03, 0.01, 0.5, 0.12, 1.3, 1, 0, 0, 0, 0, 0); glowP.orbit(e, rnd() * 6.28, rr(3, 6), rr(1.2, 2), -1.8, rr(0, 1.5), 0, 0); darkSmoke(rr(-1, 1), 0.1, TGT.z + rr(-1, 1), 1, 0.6); }
        DUMMY.dark = smooth01((u - 0.5) / 0.4) * (1 - smooth01((u - 3.2) / 1.2));
        dStain.set(0, 0, 0, TGT.z, 2.2, smooth01((u - 0.4) / 0.8), smooth01((u - 0.4) / 0.4) * clamp01(1 - (u - 5) / 2.5), 0, u);
        { const dk = smooth01((u - 0.2) / 0.5) * (1 - smooth01((u - 2.8) / 1.2)); sun.intensity = 1.6 * (1 - 0.45 * dk); hemi.intensity = 0.65 * (1 - 0.4 * dk); }
        setLightRGB(1, 0, 1.0, TGT.z + 0.5, 0.55, 0.15, 1.1, 3 * smooth01((u - 0.4) / 0.5) * (1 - smooth01((u - 2.4) / 1.2)));
      } else {   // vacío: orbe oscuro con borde violeta que absorbe; implosión en el impacto
        if (S2.imp < 0) {
          S2.orb.addScaledVector(S2.v, dt); const x = S2.orb.x, y = S2.orb.y, z = S2.orb.z;
          volB.hide(); voidSet(x, y, z, 0.22 * (1 + 0.04 * Math.sin(u * 25)), 1);
          glowP.cx = x; glowP.cy = y; glowP.cz = z; smokeP.cx = x; smokeP.cy = y; smokeP.cz = z;
          for (let i = 0, n = cnt(3); i < n; i++) { const e = glowP.emit(x, y, z, 0, 0, 0, rr(0.25, 0.5), 0.03, 0.01, 0.5, 0.12, 1.3, 1, 0, 0, 0, 0, 0); glowP.orbit(e, rnd() * 6.28, rr(5, 9), rr(0.5, 0.9), -1.8, rr(-0.5, 0.5), 0, 0); }
          if (rnd() < 0.8 * Qc.n) darkSmoke(x - S2.v.x * 0.03, y, z - S2.v.z * 0.03, 1, 0.3);
          if ((FX.fc & 1) === 0) heatP.emit(x, y, z, 0, 0, 0, 0.25, 0.9, 1.0, 1, 1, 1, 0.9, 0, 0, 0, 0, 0);
          sun.intensity = 1.6 * 0.7; hemi.intensity = 0.65 * 0.7; setLightRGB(1, x, y, z, 0.55, 0.15, 1.1, 2);
          if (z >= TGT_AIM.z - 0.4) { S2.imp = 0; ringP.emit(x, y, z, 0, 0, 0, 0.5, 0.3, 3.5, 1, 1, 1, 1, 0, 0, 0, 0, 0); for (let i = 0, n = cnt(36); i < n; i++) { _v1.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); const s = rr(2, 6); glowP.emit(x, y, z, _v1.x * s, _v1.y * s, _v1.z * s, rr(0.4, 0.9), 0.03, 0.01, 0.5, 0.12, 1.4, 1, 1.5, 0, 0, 0, 0); } darkSmoke(x, y, z, 14, 4); hitCol.setRGB(0.3, 0.05, 0.6); dummyHit(0.9, 0, 1, hitCol, 0.05); }
        } else {
          S2.imp += dt; const v = S2.imp; voidSet(S2.orb.x, S2.orb.y, S2.orb.z, 0.22 * Math.max(0, 1 - v / 0.25), Math.max(0, 1 - v / 0.25));
          DUMMY.dark = smooth01(v / 0.3) * (1 - smooth01((v - 2.5) / 1.2));
          dStain.set(0, 0, 0, TGT.z, 2.0, smooth01(v / 0.6), smooth01(v / 0.3) * clamp01(1 - (v - 4.5) / 2), 0, v);
          { const dk = 1 - smooth01((v - 1.5) / 1.5); sun.intensity = 1.6 * (1 - 0.4 * dk); hemi.intensity = 0.65 * (1 - 0.4 * dk); } setLightRGB(1, 0, 1.0, TGT.z + 0.5, 0.55, 0.15, 1.1, 2 * (1 - smooth01((v - 1.5) / 1.5)));
          if (v < 1.2 && rnd() < 0.7 * Qc.n) { glowP.cx = 0; glowP.cy = 0; glowP.cz = TGT.z; const e = glowP.emit(0, 0, TGT.z, 0, 0, 0, rr(0.5, 0.9), 0.03, 0.01, 0.5, 0.12, 1.2, 1, 0, 0, 0, 0, 0); glowP.orbit(e, rnd() * 6.28, rr(4, 7), rr(1.0, 1.8), -1.8, rr(0, 1.6), 0, 0); }
        }
      }
    }
  },
  busy: () => S2.on && S2.t < (FX.form === 0 ? 7 : 5.5),
};
/* orbe del vacío: esfera negra con borde violeta (fresnel) y remolino */
const voidMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({ uK: { value: 1 } }, FXU),
  vertexShader: 'varying vec3 vN; varying vec3 vWp; varying vec3 vO; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vO = position; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float uTime, uK; varying vec3 vN; varying vec3 vWp; varying vec3 vO; ${GLSL_NOISE}
    void main(){ vec3 V = normalize(cameraPosition - vWp); float nv = clamp(dot(normalize(vN), V), 0., 1.); float fr = pow(1. - nv, 2.4);
      float sw = fbm(vec3(vO.x*3. + uTime*1.6, vO.y*3. - uTime*1.1, vO.z*3.)); vec3 rim = vec3(.55,.12,1.5) * (fr * 2.2 + fr * sw * 1.5) * uK;
      gl_FragColor = vec4(rim, clamp(.97 * uK, 0., 1.)); }`,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
const voidMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), voidMat); voidMesh.visible = false; voidMesh.frustumCulled = false; voidMesh.renderOrder = 5; scene.add(voidMesh);
function voidSet(x, y, z, r, k) { voidMesh.position.set(x, y, z); voidMesh.scale.setScalar(Math.max(0.001, r)); voidMat.uniforms.uK.value = k; voidMesh.visible = k > 0.01 && r > 0.01; }
const _sr = E.sombra.reset; E.sombra.reset = function () { voidMesh.visible = false; _sr(); };
