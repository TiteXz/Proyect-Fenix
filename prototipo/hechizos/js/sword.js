/* Espada imbuida (1/2): separación de la espada del héroe en vaina + empuñadura, hoja propia, agarre en la mano, coreografías
   (desenvainar/envainar, imbuir, 3 tajos) con posiciones dinámicas de las manos sobre el canal de control. */
const SW = { built: false, drawn: false, attached: false, a: 0, pullS: 0, relCap: null, relIdeal: null, M: new THREE.Matrix4(), attPrev: false, imbued: null, imbueP: 0, imbueT: 0,
  lookW: 0, lookWs: 0, lookPt: new V(), L: 0.72, y0: 0.13, cuts: 0, hp: 100, hpMax: 100, phase: '', gripC: new V(), tip: new V(), mid: new V(), leftOnBlade: 0, lastLP: 0 };
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _q1 = new Q(), _q2 = new Q(), _p1 = new V(), _p2 = new V(), _p3 = new V(), _p4 = new V(), _s1 = new V();
const SWG = { sheath: new THREE.Group(), sword: new THREE.Group(), bladeMesh: null, shell: null, hilt: [] };
let swordMeta = null;
const RIGHT_G = [0, 0.85, -0.5], LEFT_G = [0, 0.85, 0.5];   // dirección de la hoja respecto a la mano en la base (n, f, n×f)

function bladeGeo() {
  const N = 28, L = SW.L, y0 = SW.y0, ring = [], pos = [], col = [];
  const zc = y => -0.035 * Math.pow((y - y0) / L, 2);
  for (let i = 0; i <= N; i++) {
    const s = i / N, y = y0 + s * L, tp = s > 0.9 ? Math.max(0, 1 - (s - 0.9) / 0.1) : 1, hw = 0.0165 * (0.82 + 0.18 * (1 - s)) * (s > 0.9 ? Math.pow(tp, 0.6) : 1), th = 0.0042 * (1 - 0.35 * s) * tp;
    const z = zc(y); ring.push([[0, y, z + hw], [-th, y, z - hw * 0.15], [0, y, z - hw], [th, y, z - hw * 0.15]]);
  }
  const shade = [1.0, 0.9, 0.7, 0.9];
  const tri = (a, b, c, ia, ib, ic) => { pos.push(...a, ...b, ...c); col.push(shade[ia], shade[ia], shade[ia], shade[ib], shade[ib], shade[ib], shade[ic], shade[ic], shade[ic]); };
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4, a = ring[i][k], b = ring[i][k2], c = ring[i + 1][k2], d = ring[i + 1][k]; tri(a, b, c, k, k2, k2); tri(a, c, d, k, k2, k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals(); return g;
}
function shellGeo() {   // tubo alrededor de la hoja: u alrededor, v a lo largo (0 guarda → 1 punta)
  const N = 24, R = 10, L = SW.L, y0 = SW.y0, pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const s = i / N, y = y0 + s * L, z = -0.035 * s * s, r = 0.016 * (s > 0.88 ? Math.max(0.15, 1 - (s - 0.88) / 0.12) : 1) + 0.004;
    for (let j = 0; j <= R; j++) { const a = j / R * 6.2832, cx = Math.cos(a), sz = Math.sin(a); pos.push(cx * r * 0.7, y, z + sz * r * 1.2); nor.push(cx, 0, sz); uv.push(j / R, s); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function envMapForBlade() {
  const pm = new THREE.PMREMGenerator(renderer), sc = new THREE.Scene();
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vP; void main(){ vec3 d = normalize(vP); vec3 c = mix(vec3(.30,.24,.17), vec3(.85,.80,.70), smoothstep(-.2, .05, d.y)); c = mix(c, vec3(.35,.55,.95), smoothstep(.05, .9, d.y)); c += vec3(6.,5.2,4.) * pow(max(dot(d, normalize(vec3(-.55,.7,-.45))), 0.), 90.); gl_FragColor = vec4(c, 1.); }' }));
  sc.add(m); const rt = pm.fromScene(sc, 0.02); pm.dispose(); m.geometry.dispose(); m.material.dispose(); return rt.texture;
}
function buildSword() {
  if (SW.built || !ready) return;
  resetBind(); char.updateMatrixWorld(true);
  const ms = []; char.traverse(o => { if (o.isSkinnedMesh && /^saya/.test(o.name)) ms.push(o); });
  const all = []; for (const m of ms) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) all.push(new V().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }
  const c = new V(); all.forEach(v => c.add(v)); c.multiplyScalar(1 / all.length);
  let a = all[0], b = all[0], best = 0; for (const v of all) if (v.distanceTo(c) > best) { best = v.distanceTo(c); a = v; } best = 0; for (const v of all) if (v.distanceTo(a) > best) { best = v.distanceTo(a); b = v; }
  const axis = b.clone().sub(a).normalize();   // punta → empuñadura
  if (axis.z < 0) { /* el eje apunta hacia la empuñadura (delante en el modelo) */ }
  // curvatura de la vaina: la panza (punto medio) respecto a la cuerda indica el lado del filo
  const mid = [], tmin = 0.3, tmax = 0.55; let mc = new V(), mn = 0; const t0c = a.clone(), tc2 = a.clone().addScaledVector(axis, 0.75);
  for (const v of all) { const t = v.clone().sub(a).dot(axis); if (t > tmin && t < tmax) { mc.add(v); mn++; } } mc.multiplyScalar(1 / Math.max(1, mn));
  const chord = a.clone().addScaledVector(axis, (mc.clone().sub(a).dot(axis))); const edgeDir = mc.sub(chord); edgeDir.addScaledVector(axis, -edgeDir.dot(axis));
  if (edgeDir.length() < 1e-4) edgeDir.set(1, 0, 0); edgeDir.normalize();
  const P0 = a.clone().addScaledVector(axis, 0.9), Y = axis.clone().negate(), Z = edgeDir.clone(), X = new V().crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y).normalize();
  const Fb = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(P0), FbInv = Fb.clone().invert();
  const Pb = B.pelvis.matrixWorld.clone(), PbInv = Pb.clone().invert();
  SW.sheathRel = PbInv.clone().multiply(Fb);
  SW.axisP = axis.clone().transformDirection(PbInv); SW.holdP = a.clone().addScaledVector(axis, 0.6).applyMatrix4(PbInv);
  const T0 = 0.752, hiltMats = [];
  for (const m of ms) {
    m.visible = false; const g = m.geometry, p = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv, ix = g.index ? g.index.array : null, n = ix ? ix.length : p.count;
    const mk = (sel, inv) => { const pos = [], nn = [], uu = []; for (let i = 0; i < n; i += 3) { if (sel[i / 3]) { for (let k = 0; k < 3; k++) { const v = ix ? ix[i + k] : i + k; pos.push(p.getX(v), p.getY(v), p.getZ(v)); nn.push(nrm.getX(v), nrm.getY(v), nrm.getZ(v)); if (uv) uu.push(uv.getX(v), uv.getY(v)); } } }
      if (!pos.length) return null; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); if (uu.length) G.setAttribute('uv', new THREE.Float32BufferAttribute(uu, 2));
      G.applyMatrix4(_m1.copy(inv).multiply(m.matrixWorld)); return G; };
    const isHilt = []; for (let i = 0; i < n; i += 3) { let t = 0; for (let k = 0; k < 3; k++) { const v = ix ? ix[i + k] : i + k; _p1.fromBufferAttribute(p, v).applyMatrix4(m.matrixWorld); t += _p1.sub(a).dot(axis); } isHilt.push(t / 3 > T0); }
    const gs = mk(isHilt.map(h => !h), PbInv), gh = mk(isHilt, FbInv);
    if (gs) { const ms2 = new THREE.Mesh(gs, m.material); ms2.castShadow = ms2.receiveShadow = true; ms2.frustumCulled = false; SWG.sheath.add(ms2); }
    if (gh) { const mh = new THREE.Mesh(gh, m.material); mh.castShadow = mh.receiveShadow = true; mh.frustumCulled = false; SWG.sword.add(mh); SWG.hilt.push(mh); }
  }
  const env = envMapForBlade();
  for (const m of ms) if (/metal/.test(m.material.name)) { m.material.envMap = env; m.material.envMapIntensity = 0.7; m.material.needsUpdate = true; }
  const bm = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.18, vertexColors: true, envMap: env, envMapIntensity: 1.5 });
  SWG.bladeMesh = new THREE.Mesh(bladeGeo(), bm); SWG.bladeMesh.castShadow = true; SWG.bladeMesh.frustumCulled = false; SWG.sword.add(SWG.bladeMesh);
  for (const g of [SWG.sheath, SWG.sword]) { g.matrixAutoUpdate = false; scene.add(g); }
  // agarre ideal en la mano (n, f, s = n×f): hoja en G, filo hacia +s para la derecha
  const nG = RIGHT_G, G = new V(nG[0], nG[1], nG[2]).normalize(), s0 = new V(0, 0, 1);
  const Zs = new V(0, 0, 1).addScaledVector(G, -G.z).normalize(), Ys = G.clone(), Xs = new V().crossVectors(Ys, Zs).normalize();
  // en la base (n,f,s) los ejes son e1,e2,e3: Zs = filo hacia −G·s... el filo mira hacia el lado «meñique» (+s en la mano derecha, s = n×f)
  const Ze = new V(0, 0, -1).addScaledVector(G, G.z).normalize(); Zs.copy(Ze); Xs.crossVectors(Ys, Zs).normalize(); Zs.crossVectors(Xs, Ys).normalize();
  SW.relIdeal = { p: new V(0.03, 0.01, 0), q: new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xs, Ys, Zs)) };
  SW.relCap = { p: new V(), q: new Q(), ok: false };
  SW.built = true; swordIdleState(); swordPost();
}
/* ---------- matrices ---------- */
function handBasis(side, out) { const P = side === 'l' ? PF.l : PF.r; _p1.copy(P.n).cross(P.f).normalize(); out.makeBasis(P.n, P.f, _p1).setPosition(P.c); return out; }
function swordPost() {
  _m1.copy(B.pelvis.matrixWorld);
  const d = -SW.pullS * 0.42, ap = SW.axisP; _m2.makeTranslation(ap.x * d, ap.y * d, ap.z * d); SWG.sheath.matrix.copy(_m1).multiply(_m2); SWG.sheath.matrixWorld.copy(SWG.sheath.matrix);
  _m3.copy(_m1).multiply(SW.sheathRel);   // espada en la vaina
  if (SW.attached) {
    handBasis('r', _m2); const H = _m2;
    if (!SW.relCap.ok || (!SW.attPrev)) { if (!SW.attPrev && SW.a < 0.05) { _m1.copy(H).invert().multiply(_m3); SW.relCap.p.setFromMatrixPosition(_m1); SW.relCap.q.setFromRotationMatrix(_m1); SW.relCap.ok = true; } }
    _p1.copy(SW.relCap.p).lerp(SW.relIdeal.p, SW.a); _q1.copy(SW.relCap.q).slerp(SW.relIdeal.q, SW.a);
    _m1.compose(_p1, _q1, _s1.set(1, 1, 1)); SW.M.copy(H).multiply(_m1);
  } else SW.M.copy(_m3);
  SW.attPrev = SW.attached;
  SWG.sword.matrix.copy(SW.M); SWG.sword.matrixWorld.copy(SW.M);
  SWG.sheath.visible = SWG.sword.visible = true;
  swordPoints();
}
function bladePoint(s, out, ox) { const y = SW.y0 + s * SW.L, z = -0.035 * s * s; return out.set(ox || 0, y, z).applyMatrix4(SW.M); }
function swordPoints() { bladePoint(1, SW.tip); bladePoint(0.45, SW.mid); SW.gripC.set(0, 0, 0).applyMatrix4(SW.M); }
// sin una pose de mano: coloca la espada en su vaina (estado inicial y al envainar)
function swordIdleState() { SW.attached = SW.drawn; SW.a = 1; SW.pullS = 0; SW.lookW = 0; if (!SW.drawn) SW.attached = false; }

/* ---------- agarre: orientación de la mano a partir de la dirección de la hoja (marco del pecho: avance, izquierda, arriba) ---------- */
const _gn0 = { r: [0, 1, 0], l: [0, -1, 0] }, _gf0 = [1, 0, 0];
const _N0 = new V(), _F0 = new V(), _S0 = new V(), _G0 = new V(), _Bd = new V(), _nq = new Q(), _rq = new Q();
function gripOrient(side, bd, roll, c, iN, iD) {
  const g = side === 'r' ? RIGHT_G : LEFT_G; _N0.set(..._gn0[side]); _F0.set(..._gf0); _S0.crossVectors(_N0, _F0);
  _G0.set(0, 0, 0).addScaledVector(_N0, g[0]).addScaledVector(_F0, g[1]).addScaledVector(_S0, g[2]).normalize();
  _Bd.set(bd[0], bd[1], bd[2]).normalize(); _nq.setFromUnitVectors(_G0, _Bd);
  if (roll) { _rq.setFromAxisAngle(_Bd, roll); _nq.premultiply(_rq); }
  _N0.applyQuaternion(_nq); _F0.applyQuaternion(_nq);
  c[iN] = _N0.x; c[iN + 1] = _N0.y; c[iN + 2] = _N0.z; c[iD] = _F0.x; c[iD + 1] = _F0.y; c[iD + 2] = _F0.z;
}
const _bw = new V(), _bn = new V();
function toBody(w, out) { _bw.subVectors(w, chestP); return out.set(_bw.dot(fT), _bw.dot(lT), _bw.dot(UP)); }
function dirToBody(w, out) { return out.set(w.dot(fT), w.dot(lT), w.dot(UP)); }
function wristFromPalm(palmW, n, f, out) { return out.copy(palmW).addScaledVector(f, -0.078).addScaledVector(n, -0.02); }
const _hw = new V(), _hn = new V(), _hf = new V();
// la mano `side` agarra con la palma en `palmW`, hoja en dirección bdBody; escribe pos/orient en `raw` con peso w
function setHandGrip(side, palmW, bdBody, roll, w) {
  if (w <= 0) return; const oP = side === 'r' ? CH.Rp : CH.Lp, oN = side === 'r' ? CH.Rn : CH.Ln, oD = side === 'r' ? CH.Rd : CH.Ld;
  gripOrient(side, bdBody, roll, tmpG, 0, 3);
  _hn.set(tmpG[0], tmpG[1], tmpG[2]); _hf.set(tmpG[3], tmpG[4], tmpG[5]);
  // n y f están en marco del cuerpo: se pasan a mundo para restar el offset muñeca→palma
  _hw.set(0, 0, 0).addScaledVector(fT, _hf.x).addScaledVector(lT, _hf.y).addScaledVector(UP, _hf.z); _bn.set(0, 0, 0).addScaledVector(fT, _hn.x).addScaledVector(lT, _hn.y).addScaledVector(UP, _hn.z);
  wristFromPalm(palmW, _bn, _hw, _p4); toBody(_p4, _p3);
  for (let k = 0; k < 3; k++) { raw[oP + k] += (_p3.getComponent(k) - raw[oP + k]) * w; raw[oN + k] += (tmpG[k] - raw[oN + k]) * w; raw[oD + k] += (tmpG[3 + k] - raw[oD + k]) * w; }
}
const tmpG = new Float32Array(6);
// la hoja (dirección bd en cuerpo) para la mano derecha: convierte el canal Rd (semántica «dirección de la hoja») a (Rn, Rd)
function convertRightBlade(roll) { _p2.set(raw[CH.Rd], raw[CH.Rd + 1], raw[CH.Rd + 2]); tmpBd[0] = _p2.x; tmpBd[1] = _p2.y; tmpBd[2] = _p2.z; gripOrient('r', tmpBd, roll || 0, raw, CH.Rn, CH.Rd); }
const tmpBd = [0, 0, 0];
// mano izquierda agarrando la empuñadura (agarre a dos manos) con peso w
function leftOnPommel(w, yLoc) {
  if (w <= 0) return; _p2.set(0, yLoc === undefined ? -0.075 : yLoc, 0).applyMatrix4(SW.M);   // centro de palma izq. en el puño
  // dirección de la hoja en el cuerpo: eje Y de la espada
  _p1.set(0, 1, 0).transformDirection(SW.M); dirToBody(_p1, _p3); tmpBd[0] = _p3.x; tmpBd[1] = _p3.y; tmpBd[2] = _p3.z;
  setHandGrip('l', _p2, tmpBd, 0.0, w);
}

/* ---------- coreografías ---------- */
const FGRIP = [0.9, 1.05, 0.8, 0, 0, 0.9];
const REST_DRAWN = new Float32Array(REST);
(function () { const set = (i, a) => a.forEach((v, k) => REST_DRAWN[i + k] = v);
  set(CH.Rp, [0.36, -0.06, -0.26]); set(CH.Rd, [0.8, 0, 0.6]); set(CH.Rf, FGRIP); set(CH.Lf, FGRIP); set(CH.Lp, [0.3, 0.02, -0.3]); REST_DRAWN[CH.wide] = 0.04; REST_DRAWN[CH.step] = 0; REST_DRAWN[CH.dip] = 0.03; })();
const GUARD = { rp: [0.36, -0.06, -0.26], rd: [0.8, 0, 0.6] };
const gk = { rp: GUARD.rp, rd: GUARD.rd, rf: FGRIP, lf: FGRIP, yaw: 0, hip: 0, pitch: 0, dip: 0.03, step: 0, shz: 0, shx: 0, wide: 0.04, roll: 0, look: 0 };
const SWORD = {};
const smoothT = (t, a, b) => smooth01((t - a) / (b - a));
const _sh = new V(), _lh = new V();
function dynDraw(tt) {
  SW.attached = tt > 0.52; SW.a = smoothT(tt, 0.62, 1.0);
  SW.pullS = smoothT(tt, 0.58, 0.95) * (1 - smoothT(tt, 1.05, 1.45)); SW.lookW = 0;
  const pullH = 0.32 * smoothT(tt, 0.55, 0.95), kw = smoothT(tt, 0.98, 1.4), kb = smoothT(tt, 0.7, 1.35);
  convertRightBlade(0);                                   // claves de la guardia (Rd = dirección de la hoja)
  _m3.copy(B.pelvis.matrixWorld).multiply(SW.sheathRel);   // espada en la vaina
  _p1.set(0, 1, 0).transformDirection(_m3);
  _sh.set(0, 0, 0).applyMatrix4(_m3).addScaledVector(_p1, -pullH);   // centro del puño, tirando hacia el lado de la empuñadura
  dirToBody(_p1, _p3); _p2.set(raw[CH.Rd], raw[CH.Rd + 1], raw[CH.Rd + 2]);
  // dirección de la hoja: la de la vaina mientras sale; después hacia la guardia (clave)
  tmpBd[0] = _p3.x; tmpBd[1] = _p3.y; tmpBd[2] = _p3.z;
  _bn.set(GUARD.rd[0], GUARD.rd[1], GUARD.rd[2]).normalize(); _p3.normalize().lerp(_bn, kb).normalize(); tmpBd[0] = _p3.x; tmpBd[1] = _p3.y; tmpBd[2] = _p3.z;
  setHandGrip('r', _sh, tmpBd, 0, 1 - kw);
  // mano izquierda: al puño al terminar; antes sujeta la vaina
  leftOnPommel(smoothT(tt, 1.05, 1.5));
  const wl = smoothT(tt, 0.08, 0.36) * (1 - smoothT(tt, 0.98, 1.28));
  if (wl > 0) {
    _lh.copy(SW.holdP).applyMatrix4(SWG.sheath.matrix); _p1.set(0, 1, 0).transformDirection(_m3); dirToBody(_p1, _p3); tmpBd[0] = _p3.x; tmpBd[1] = _p3.y; tmpBd[2] = _p3.z;
    setHandGrip('l', _lh, tmpBd, 0, wl);
  }
}
// guardia o tajo: Rd de las claves = dirección de la hoja; mano izquierda en el puño
function dynBlade(tt, wLeft) { SW.attached = true; SW.a = 1; SW.pullS = 0; convertRightBlade(0); leftOnPommel(wLeft === undefined ? 1 : wLeft); }
function swordDynIdle() { SW.attached = true; SW.a = 1; SW.pullS = 0; SW.lookW = 0; convertRightBlade(0); leftOnPommel(1); }
function dynImbue(tt) {
  SW.attached = true; SW.a = 1; SW.pullS = 0; convertRightBlade(0);
  const p = smoothT(tt, 0.55, 1.45); SW.imbueSlide = p;
  const wl = smoothT(tt, 0.25, 0.55) * (1 - smoothT(tt, 1.5, 1.8));
  leftOnPommel(1 - wl);
  if (wl > 0) {
    bladePoint(0.08 + 0.9 * p, _p2, 0.07); _p1.set(-1, 0, 0).transformDirection(SW.M); _p4.copy(_p1);   // palma mirando la hoja (−X de la espada)
    _p1.set(0, 1, 0).transformDirection(SW.M); dirToBody(_p1, _p3); tmpBd[0] = _p3.x; tmpBd[1] = _p3.y; tmpBd[2] = _p3.z;
    setHandGripOpen(_p2, tmpBd, wl);
  }
  SW.lookW = smoothT(tt, 0.2, 0.5) * (1 - smoothT(tt, 1.5, 1.85)); bladePoint(Math.min(1, 0.1 + 0.9 * p), SW.lookPt, 0);
}
// mano izquierda abierta: palma hacia la hoja (normal = −X de la espada), dedos a lo largo de la hoja
function setHandGripOpen(palmW, bdBody, w) {
  _p1.set(-1, 0, 0).transformDirection(SW.M); dirToBody(_p1, _p3); const n = [_p3.x, _p3.y, _p3.z];
  _hf.set(bdBody[0], bdBody[1], bdBody[2]).normalize(); _hf.addScaledVector(_p3, -_hf.dot(_p3)).normalize();
  _hw.set(0, 0, 0).addScaledVector(fT, _hf.x).addScaledVector(lT, _hf.y).addScaledVector(UP, _hf.z); _bn.set(0, 0, 0).addScaledVector(fT, n[0]).addScaledVector(lT, n[1]).addScaledVector(UP, n[2]);
  wristFromPalm(palmW, _bn, _hw, _p4); toBody(_p4, _p1);
  const oP = CH.Lp, oN = CH.Ln, oD = CH.Ld;
  for (let k = 0; k < 3; k++) { raw[oP + k] += (_p1.getComponent(k) - raw[oP + k]) * w; raw[oN + k] += (n[k] - raw[oN + k]) * w; raw[oD + k] += (_hf.getComponent(k) - raw[oD + k]) * w; }
}
function dynSlash(tt) { dynBlade(tt, 1); SW.lookW = 0; }

const GRD = { lp: [0.3, 0.02, -0.3] };
const backToGuard = (t, o) => K(t, Object.assign({ rp: GUARD.rp, rd: GUARD.rd, rf: FGRIP, lf: FGRIP, yaw: 0, hip: 0, pitch: 0, dip: 0.03, step: 0, shz: 0, shx: 0, wide: 0.04, roll: 0, look: 0, e: 's' }, o || {}));
SWORD.desenvainar = { name: 'desenvainar', lead: 'r', dur: 1.8, chain: 1.6, ev: [[0.52, 'grab'], [1.0, 'drawn']], dyn: dynDraw, keys: compile([K(0, { rp: [0.2, 0.3, -0.3], rd: [0, 1, 0], rf: FING.cup, lf: FING.cup, yaw: 0, hip: 0, pitch: 0, dip: 0.0, step: 0, wide: 0, look: 0 }),
  K(0.45, { rp: [0.2, 0.3, -0.3], rd: [0, 1, 0], rf: FING.cup, lf: FING.flat, yaw: 0.5, hip: 0.25, pitch: 0.05, dip: 0.05, step: -0.1, wide: 0.06, e: 's' }),
  K(0.62, { rf: FGRIP, yaw: 0.52, hip: 0.28, e: 'o' }),
  K(0.95, { yaw: 0.3, hip: 0.15, step: -0.34, dip: 0.08, pitch: 0.0, e: 's' }),
  K(1.4, { rp: GUARD.rp, rd: GUARD.rd, lf: FGRIP, yaw: 0, hip: 0, step: -0.1, dip: 0.05, wide: 0.06, e: 's' }),
  K(1.8, { rp: GUARD.rp, rd: GUARD.rd, yaw: 0, hip: 0, step: 0, dip: 0.03, wide: 0.04, e: 's' })], REST) };
// envainar: las mismas claves recorridas hacia atrás
SWORD.envainar = { name: 'envainar', lead: 'r', dur: 1.8, rev: true, chain: 0, ev: [[0.8, 'undrawn'], [1.28, 'ungrab']], dyn: dynDraw, keys: SWORD.desenvainar.keys };
const baseK = (o) => compile([K(0, Object.assign({ rp: GUARD.rp, rd: GUARD.rd, rf: FGRIP, lf: FGRIP, yaw: 0, hip: 0, pitch: 0, dip: 0.03, step: 0, shz: 0, shx: 0, wide: 0.04, look: 0 }, {}))].concat(o), REST_DRAWN);
SWORD.imbuir = { name: 'imbuir', lead: 'r', dur: 2.0, chain: 1.8, ev: [[0.35, 'imbuir']], dyn: dynImbue, keys: baseK([
  K(0.5, { rp: [0.3, 0.0, -0.1], rd: [0.1, 0.97, 0.22], rf: FGRIP, lf: FING.flat, yaw: 0.12, pitch: 0.05, dip: 0.04, e: 's' }),
  K(1.5, { rp: [0.3, 0.0, -0.1], rd: [0.1, 0.97, 0.22], lf: FING.flat, e: 'l' }),
  backToGuard(2.0)]) };
SWORD.tajo1 = { name: 'tajo1', lead: 'r', dur: 1.15, chain: 0.78, cutIdx: 0, roll: -0.65, ev: [[0.45, 'corte']], dyn: dynSlash, keys: baseK([
  K(0.3, { rp: [0.1, -0.34, 0.4], rd: [-0.35, -0.25, 0.9], yaw: -0.45, hip: -0.25, pitch: -0.05, shz: -0.05, step: -0.05, dip: 0.05, e: 's' }),
  K(0.45, { rp: [0.52, 0.12, -0.3], rd: [0.9, 0.35, -0.25], yaw: 0.38, hip: 0.3, pitch: 0.22, step: 0.34, dip: 0.1, shz: 0.06, e: 'o' }),
  K(0.7, { rp: [0.45, 0.3, -0.42], rd: [0.55, 0.8, -0.2], yaw: 0.42, e: 'o' }),
  backToGuard(1.15)]) };
SWORD.tajo2 = { name: 'tajo2', lead: 'r', dur: 1.15, chain: 0.78, cutIdx: 1, roll: 0.65, ev: [[0.44, 'corte']], dyn: dynSlash, keys: baseK([
  K(0.28, { rp: [0.35, 0.28, -0.5], rd: [0.6, 0.7, -0.35], yaw: 0.5, hip: 0.3, pitch: 0.15, step: 0.1, dip: 0.07, e: 's' }),
  K(0.44, { rp: [0.5, -0.3, 0.2], rd: [0.7, -0.7, 0.15], yaw: -0.45, hip: -0.3, pitch: 0.05, step: 0.3, dip: 0.08, e: 'o' }),
  K(0.7, { rp: [0.28, -0.38, 0.42], rd: [0.1, -0.5, 0.85], yaw: -0.5, e: 'o' }),
  backToGuard(1.15)]) };
SWORD.tajo3 = { name: 'tajo3', lead: 'r', dur: 1.35, chain: 0.95, cutIdx: 2, roll: Math.PI / 2, ev: [[0.54, 'corte']], dyn: dynSlash, keys: baseK([
  K(0.36, { rp: [0.14, -0.05, 0.62], rd: [-0.5, 0, 0.86], pitch: -0.2, dip: 0.03, step: -0.08, e: 's' }),
  K(0.54, { rp: [0.62, -0.03, -0.3], rd: [0.97, 0, -0.2], pitch: 0.4, dip: 0.17, step: 0.4, shz: 0.08, e: 'o' }),
  K(0.9, { rd: [1, 0, -0.35], pitch: 0.38, e: 'l' }),
  backToGuard(1.35)]) };
