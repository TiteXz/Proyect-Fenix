/* Coreografías de lanzamiento: claves por canal (posición de manos en el marco del pecho: avance, izquierda, arriba),
   muelles subamortiguados (follow-through) y paso fijo. Anticipación → acción → recuperación. */
const FING = {
  rel: [0.22, 0.40, 0.30, 1, 0, 0], claw: [0.55, 0.95, 0.70, 2.2, 0, 0.3], fist: [1.30, 1.60, 1.15, 0, 0, 1], flat: [0.02, 0.06, 0.05, 0.5, 0, -0.5],
  spread: [0.08, 0.15, 0.10, 3.0, 0, -0.7], point: [0.15, 0.25, 0.20, 0.6, 1, 1], cup: [0.32, 0.5, 0.35, 1.5, 0, 0], thrust: [0.05, 0.10, 0.08, 1.6, 0, -0.4],
};
const REST = new Float32Array(NCH);
(function () {
  const set = (i, a) => a.forEach((v, k) => REST[i + k] = v);
  set(CH.Lp, [0.04, 0.27, -0.56]); set(CH.Ln, [0, -1, 0.1]); set(CH.Ld, [0.12, 0.05, -1]);
  set(CH.Rp, [0.04, -0.27, -0.56]); set(CH.Rn, [0, 1, 0.1]); set(CH.Rd, [0.12, -0.05, -1]);
  set(CH.Lf, FING.rel); set(CH.Rf, FING.rel); REST[CH.gaze] = 1;
})();
const sym = p => [p[0], -p[1], p[2]];
// una clave: t, y campos opcionales. Lo que no se indica se mantiene de la clave anterior.
function K(t, o) { return Object.assign({ t }, o); }
const SCAL = ['yaw', 'pitch', 'roll', 'dip', 'shx', 'shz', 'step', 'look', 'hip', 'gaze', 'wide'];
function compile(keys, base) {
  const out = []; let prev = base || REST;
  for (const k of keys) {
    const a = new Float32Array(prev); const set = (i, v) => { if (v) for (let j = 0; j < v.length; j++) a[i + j] = v[j]; };
    set(CH.Lp, k.lp); set(CH.Ln, k.ln); set(CH.Ld, k.ld); set(CH.Rp, k.rp); set(CH.Rn, k.rn); set(CH.Rd, k.rd); set(CH.Lf, k.lf); set(CH.Rf, k.rf);
    SCAL.forEach(n => { if (k[n] !== undefined) a[CH[n]] = k[n]; });
    out.push({ t: k.t, v: a, e: k.e || 's' }); prev = a;
  }
  return out;
}
const EASE = { s: x => x * x * (3 - 2 * x), o: x => 1 - (1 - x) * (1 - x) * (1 - x), i: x => x * x * x, l: x => x, b: x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); } };
function sampleKeys(keys, t, out) {
  if (t <= keys[0].t) { out.set(keys[0].v); return; }
  const n = keys.length;
  if (t >= keys[n - 1].t) { out.set(keys[n - 1].v); return; }
  let i = 1; while (keys[i].t < t) i++;
  const a = keys[i - 1], b = keys[i], x = EASE[b.e]((t - a.t) / (b.t - a.t));
  for (let c = 0; c < NCH; c++) out[c] = a.v[c] + (b.v[c] - a.v[c]) * x;
}
const rest0 = K(0, { yaw: 0, pitch: 0, roll: 0, dip: 0, shx: 0, shz: 0, step: 0, look: 0, hip: 0, wide: 0 });
const vec = (a, b, c) => [a, b, c];

/* ---- hechizos ---- */
const SPELLS = {};
SPELLS.fuego = { lead: 'l', dur: 1.8, rel: 1.12, ev: [[0.12, 'carga'], [1.12, 'suelta']], keys: compile([rest0,
  K(0.40, { lp: [0.40, 0.15, -0.02], rp: [0.40, -0.15, -0.02], ln: [0, -1, 0.1], rn: [0, 1, 0.1], ld: [0.8, 0, 0.6], rd: [0.8, 0, 0.6], lf: FING.claw, rf: FING.claw, yaw: -0.12, pitch: 0.02, dip: 0.05, e: 's' }),
  K(0.85, { lp: [0.18, 0.08, -0.12], rp: [0.20, -0.30, -0.10], ln: [0, -1, 0.2], rn: [-0.2, 0.9, 0.2], ld: [0.9, -0.2, 0.3], rd: [0.9, -0.3, 0.4], yaw: -0.65, hip: -0.25, pitch: -0.06, dip: 0.12, shx: -0.03, shz: -0.03, step: -0.05, wide: 0.03, e: 's' }),
  K(1.12, { lp: [0.70, 0.11, 0.03], rp: [0.70, -0.11, 0.03], ln: [-0.1, -1, 0.3], rn: [-0.1, 1, 0.3], ld: [0.3, -0.1, 1], rd: [0.3, 0.1, 1], lf: FING.thrust, rf: FING.thrust, yaw: 0.18, hip: 0.12, pitch: 0.22, dip: 0.07, shz: 0.08, step: 0.42, e: 'o' }),
  K(1.40, { lp: [0.72, 0.12, 0.05], rp: [0.72, -0.12, 0.05], yaw: 0.14, pitch: 0.22, step: 0.42, dip: 0.06, e: 'l' }),
  K(1.80, { lp: REST.slice(CH.Lp, CH.Lp + 3), rp: REST.slice(CH.Rp, CH.Rp + 3), ln: [0, -1, 0.1], rn: [0, 1, 0.1], ld: [0.12, 0.05, -1], rd: [0.12, -0.05, -1], lf: FING.rel, rf: FING.rel, yaw: 0, hip: 0, pitch: 0, dip: 0, shz: 0, shx: 0, step: 0, wide: 0, e: 's' })]) };
SPELLS.rayo = { lead: 'r', dur: 1.9, rel: 1.0, ev: [[0.1, 'carga'], [1.0, 'suelta']], keys: compile([rest0,
  K(0.50, { rp: [0.05, -0.16, 0.70], rn: [0.3, 0.2, 1], rd: [0.15, -0.1, 1], rf: FING.spread, lp: [0.10, 0.30, -0.32], ln: [0, -0.4, 0.9], ld: [0.4, 0.1, -0.9], lf: FING.fist, pitch: -0.18, look: 1, yaw: 0.1, dip: 0.02, e: 'o' }),
  K(0.62, { rp: [0.06, -0.15, 0.72], lp: [0.10, 0.31, -0.30], e: 's' }),
  K(0.74, { rp: [0.04, -0.17, 0.69], lp: [0.11, 0.29, -0.33], e: 's' }),
  K(0.86, { rp: [0.07, -0.16, 0.73], lp: [0.10, 0.31, -0.31], pitch: -0.22, e: 's' }),
  K(1.00, { rp: [0.66, -0.10, 0.10], rn: [-0.2, 1, 0.2], rd: [1, 0, 0.08], rf: FING.point, pitch: 0.26, look: 0, yaw: 0.14, hip: 0.1, dip: 0.07, step: 0.34, shz: 0.05, lp: [0.0, 0.34, -0.20], e: 'i' }),
  K(1.45, { rp: [0.68, -0.10, 0.09], pitch: 0.24, e: 'l' }),
  K(1.90, { rp: REST.slice(CH.Rp, CH.Rp + 3), rn: [0, 1, 0.1], rd: [0.12, -0.05, -1], rf: FING.rel, lp: REST.slice(CH.Lp, CH.Lp + 3), ln: [0, -1, 0.1], ld: [0.12, 0.05, -1], lf: FING.rel, pitch: 0, yaw: 0, hip: 0, dip: 0, shz: 0, step: 0, e: 's' })]) };
SPELLS.hielo = { lead: 'l', dur: 1.8, rel: 0.78, ev: [[0.1, 'carga'], [0.78, 'suelta']], keys: compile([rest0,
  K(0.45, { rp: [0.02, -0.55, 0.12], rn: [0.5, 0.3, 0.8], rd: [-0.2, -1, 0.2], rf: FING.spread, lp: [0.12, 0.46, -0.10], ln: [0, -0.2, -1], ld: [0.3, 1, 0], lf: FING.flat, yaw: -0.55, hip: -0.22, roll: 0.05, dip: 0.08, shx: -0.04, e: 's' }),
  K(0.62, { rp: [0.52, -0.22, 0.04], rn: [0.2, 0.6, 0.7], rd: [0.4, -1, 0.1], yaw: -0.1, hip: -0.05, step: 0.2, pitch: 0.12, e: 'o' }),
  K(0.78, { rp: [0.50, 0.52, 0.08], rn: [0.1, 0.5, 0.8], rd: [0.3, 1, 0.1], yaw: 0.45, hip: 0.2, step: 0.42, pitch: 0.2, dip: 0.1, shz: 0.08, lp: [0.08, 0.50, 0.0], e: 'o' }),
  K(1.15, { rp: [0.46, 0.58, 0.12], yaw: 0.42, step: 0.42, pitch: 0.18, e: 'l' }),
  K(1.80, { rp: REST.slice(CH.Rp, CH.Rp + 3), rn: [0, 1, 0.1], rd: [0.12, -0.05, -1], rf: FING.rel, lp: REST.slice(CH.Lp, CH.Lp + 3), ln: [0, -1, 0.1], ld: [0.12, 0.05, -1], lf: FING.rel, yaw: 0, hip: 0, pitch: 0, dip: 0, shz: 0, shx: 0, step: 0, roll: 0, e: 's' })]) };
SPELLS.tierra = { lead: 'r', dur: 2.0, rel: 1.12, ev: [[0.1, 'carga'], [1.12, 'suelta']], keys: compile([rest0,
  K(0.50, { lp: [0.12, 0.20, 0.60], rp: [0.12, -0.20, 0.60], ln: [0.3, -0.8, 0.2], rn: [0.3, 0.8, 0.2], ld: [0.1, 0.2, 1], rd: [0.1, -0.2, 1], lf: FING.fist, rf: FING.fist, pitch: -0.2, dip: 0.04, wide: 0.05, look: 0.3, e: 'o' }),
  K(0.98, { lp: [0.5, 0.22, -0.7], rp: [0.78, -0.10, -0.85], ln: [0.2, -1, 0.1], rn: [0.2, 0.3, 0.9], ld: [0.9, 0, -0.5], rd: [0.4, 0, -1], lf: FING.fist, rf: FING.fist, pitch: 0.78, dip: 0.46, wide: 0.14, shz: 0.1, step: 0.18, yaw: 0.1, look: 0, e: 'i' }),
  K(1.5, { pitch: 0.75, dip: 0.44, e: 'l' }),
  K(2.0, { lp: REST.slice(CH.Lp, CH.Lp + 3), rp: REST.slice(CH.Rp, CH.Rp + 3), ln: [0, -1, 0.1], rn: [0, 1, 0.1], ld: [0.12, 0.05, -1], rd: [0.12, -0.05, -1], lf: FING.rel, rf: FING.rel, pitch: 0, dip: 0, wide: 0, shz: 0, step: 0, yaw: 0, e: 's' })]) };
(function () {   // aire: dos círculos de brazos con giro de cadera
  const keys = [rest0], R = 0.40;
  const ph0 = Math.PI * 0.9;
  for (let k = 0; k <= 14; k++) {
    const u = k / 14, a = ph0 + u * Math.PI * 4, t = 0.12 + u * 0.78, ease = Math.sin(u * Math.PI * 0.5);
    const lp = [0.34 + 0.05 * Math.sin(a * 0.5), 0.12 + R * Math.cos(a), 0.0 + R * Math.sin(a)];
    const rp = [0.34 + 0.05 * Math.sin(a * 0.5), -0.12 - R * Math.cos(a + 0.0), 0.0 + R * Math.sin(a + 0.0)];
    keys.push(K(t, { lp, rp, ln: [0.2, -Math.cos(a) * 0.3, -Math.sin(a)], rn: [0.2, Math.cos(a) * 0.3, -Math.sin(a)], ld: [0.4, Math.sin(a) * 0.5, Math.cos(a) * 0.4 + 0.3], rd: [0.4, -Math.sin(a) * 0.5, Math.cos(a) * 0.4 + 0.3],
      lf: FING.flat, rf: FING.flat, hip: -0.45 + 0.9 * (u * u * (3 - 2 * u)), yaw: -0.35 + 0.55 * u, roll: 0.1 * Math.sin(a), dip: 0.07 + 0.03 * Math.sin(a * 0.5), step: 0.2 * u, wide: 0.04, e: 'l' }));
  }
  keys.push(K(1.05, { lp: [0.72, 0.14, 0.08], rp: [0.72, -0.14, 0.08], ln: [0, -1, 0.2], rn: [0, 1, 0.2], ld: [0.2, 0, 1], rd: [0.2, 0, 1], lf: FING.thrust, rf: FING.thrust, hip: 0.2, yaw: 0.25, pitch: 0.2, step: 0.4, e: 'o' }));
  keys.push(K(1.5, { lp: [0.72, 0.15, 0.08], rp: [0.72, -0.15, 0.08], e: 'l' }));
  keys.push(K(1.9, { lp: REST.slice(CH.Lp, CH.Lp + 3), rp: REST.slice(CH.Rp, CH.Rp + 3), ln: [0, -1, 0.1], rn: [0, 1, 0.1], ld: [0.12, 0.05, -1], rd: [0.12, -0.05, -1], lf: FING.rel, rf: FING.rel, hip: 0, yaw: 0, pitch: 0, dip: 0, wide: 0, step: 0, roll: 0, e: 's' }));
  SPELLS.aire = { lead: 'l', dur: 1.9, rel: 1.05, ev: [[0.1, 'carga'], [1.05, 'suelta']], keys: compile(keys) };
})();
SPELLS.luz = { lead: 'r', dur: 1.9, rel: 0.95, ev: [[0.1, 'carga'], [0.95, 'suelta']], keys: compile([rest0,
  K(0.45, { lp: [0.30, 0.04, -0.02], rp: [0.30, -0.04, -0.02], ln: [0, -1, 0], rn: [0, 1, 0], ld: [0.3, 0, 1], rd: [0.3, 0, 1], lf: FING.flat, rf: FING.flat, pitch: 0.03, dip: 0.03, look: 0.0, e: 's' }),
  K(0.62, { lp: [0.31, 0.05, 0.0], rp: [0.31, -0.05, 0.0], dip: 0.06, pitch: 0.06, e: 's' }),
  K(0.95, { lp: [0.26, 0.42, 0.52], rp: [0.26, -0.42, 0.52], ln: [-0.1, -0.2, 1], rn: [-0.1, 0.2, 1], ld: [0.5, 0.8, 0.3], rd: [0.5, -0.8, 0.3], lf: FING.spread, rf: FING.spread, pitch: -0.2, dip: -0.0, look: 0.8, wide: 0.02, e: 'o' }),
  K(1.45, { lp: [0.28, 0.46, 0.56], rp: [0.28, -0.46, 0.56], pitch: -0.24, look: 1, e: 'l' }),
  K(1.9, { lp: REST.slice(CH.Lp, CH.Lp + 3), rp: REST.slice(CH.Rp, CH.Rp + 3), ln: [0, -1, 0.1], rn: [0, 1, 0.1], ld: [0.12, 0.05, -1], rd: [0.12, -0.05, -1], lf: FING.rel, rf: FING.rel, pitch: 0, dip: 0, look: 0, wide: 0, e: 's' })]) };
SPELLS.sombra = { lead: 'l', dur: 1.9, rel: 0.95, ev: [[0.1, 'carga'], [0.95, 'suelta']], keys: compile([rest0,
  K(0.42, { rp: [0.62, -0.12, 0.06], rn: [0, 1, -0.2], rd: [1, 0, 0.0], rf: FING.claw, lp: [0.02, 0.36, -0.26], ln: [0, -1, -0.2], ld: [0.2, 0.5, -1], lf: FING.cup, pitch: 0.16, yaw: 0.05, dip: 0.07, e: 'o' }),
  K(0.60, { rp: [0.66, -0.12, 0.05], rf: [0.7, 1.15, 0.85, 2.4, 0, 0.5], e: 's' }),
  K(0.95, { rp: [0.14, -0.14, -0.04], rn: [0.2, 1, 0.2], rd: [0.6, -0.2, 0.7], rf: FING.fist, pitch: 0.36, yaw: -0.3, hip: -0.2, dip: 0.14, step: 0.12, shz: 0.04, lp: [-0.05, 0.40, -0.30], e: 'i' }),
  K(1.35, { rp: [0.12, -0.15, -0.06], pitch: 0.34, e: 'l' }),
  K(1.9, { lp: REST.slice(CH.Lp, CH.Lp + 3), rp: REST.slice(CH.Rp, CH.Rp + 3), ln: [0, -1, 0.1], rn: [0, 1, 0.1], ld: [0.12, 0.05, -1], rd: [0.12, -0.05, -1], lf: FING.rel, rf: FING.rel, pitch: 0, yaw: 0, hip: 0, dip: 0, step: 0, shz: 0, e: 's' })]) };

/* ---- controlador: muelles por grupo de canal ---- */
const raw = new Float32Array(NCH), cur = new Float32Array(NCH), prv = new Float32Array(NCH), vl = new Float32Array(NCH), tmpC = new Float32Array(NCH);
const SPW = new Float32Array(NCH), SPZ = new Float32Array(NCH);
(function () {
  const g = (a, b, w, z) => { for (let i = a; i < b; i++) { SPW[i] = w; SPZ[i] = z; } };
  g(0, 3, 24, 0.55); g(9, 12, 24, 0.55); g(3, 9, 16, 0.8); g(12, 18, 16, 0.8); g(18, 30, 26, 0.65);
  g(CH.yaw, CH.roll + 1, 15, 0.62); g(CH.dip, CH.dip + 1, 14, 0.62); g(CH.shx, CH.shz + 1, 11, 0.9); g(CH.step, CH.step + 1, 17, 0.8);
  g(CH.look, CH.look + 1, 9, 0.9); g(CH.hip, CH.hip + 1, 13, 0.8); g(CH.gaze, CH.gaze + 1, 10, 1); g(CH.wide, CH.wide + 1, 12, 0.9);
})();
raw.set(REST); cur.set(REST); prv.set(REST);
const CAST = { active: false, spell: null, id: '', form: 0, t: 0, evI: 0, spellT: 0 };
function ctlStep(dt) {
  prv.set(cur);
  if (CAST.spell) {
    CAST.t += dt; const sp = CAST.spell, tt = sp.rev ? sp.dur - CAST.t : CAST.t; sampleKeys(sp.keys, tt, raw);
    if (sp.dyn) sp.dyn(tt);
    if (CAST.t > sp.dur + 0.4) { CAST.active = false; CAST.spell = null; if (typeof swordIdleState === 'function') swordIdleState(); }
  } else if (typeof SW !== 'undefined' && SW.built && SW.drawn) { raw.set(REST_DRAWN); swordDynIdle(); } else raw.set(REST);
  for (let i = 0; i < NCH; i++) {
    const w = SPW[i], z = SPZ[i];
    const a = w * w * (raw[i] - cur[i]) - 2 * z * w * vl[i];
    vl[i] += a * dt; cur[i] += vl[i] * dt;
  }
}
function ctlInterp(a) { for (let i = 0; i < NCH; i++) tmpC[i] = prv[i] + (cur[i] - prv[i]) * a; return tmpC; }
