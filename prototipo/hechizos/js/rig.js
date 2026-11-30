/* Personaje (heroe.glb, MakeHuman): carga, IK de piernas y brazos, manos y dedos, mirada. Capa procedural sobre el clip «reposo». */
let char = null, mixer = null, acts = {}, B = {}, ready = false;
const pivot = new THREE.Group(); scene.add(pivot);
let headFwdLocal = new V(0, 0, 1);
const tA = new V(), tB = new V(), tC = new V(), tD = new V(), tE = new V(), tF = new V(), tG = new V(), tq = new Q(), tq2 = new Q(), tq3 = new Q(), qR = new Q(), qS = new Q();
const wp = (o, out) => o.getWorldPosition(out);
const H = { l: null, r: null }, LEG = { l: null, r: null };
let bones = [], bind = [];
function b64ToBuf(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
function find0(root, n) { let r = null; root.traverse(o => { if (!r && o.isBone && o.name === n) r = o; }); return r; }
function resetBind() { for (let i = 0; i < bones.length; i++) { bones[i].quaternion.copy(bind[i][0]); bones[i].position.copy(bind[i][1]); } }
function rotWorld(bone, q) {
  bone.getWorldQuaternion(tq2); tq2.premultiply(q);
  bone.parent.getWorldQuaternion(tq3); bone.quaternion.copy(tq3.invert().multiply(tq2)); bone.updateMatrixWorld(true);
}
function aim(bone, child, dir, w = 1) {
  wp(bone, tA); wp(child, tB); tB.sub(tA).normalize();
  tq.setFromUnitVectors(tB, tC.copy(dir).normalize());
  if (w < 1) tq.slerp(tq3.identity(), 1 - w);
  rotWorld(bone, tq);
}
function palmNormal(h, out) { h.hand.getWorldQuaternion(tq3); return out.copy(h.palm).applyQuaternion(tq3); }

new THREE.GLTFLoader().parse(b64ToBuf(GLB_B64), '', gltf => {
  char = gltf.scene;
  char.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  pivot.add(char);
  const find = n => find0(char, n);
  char.updateMatrixWorld(true);
  { const f = find('foot_l'), bl = find('ball_l');   // MakeHuman exporta mirando a −Z: se gira para mirar a +Z
    if (f && bl) { const d = wp(bl, new V()).sub(wp(f, new V())); if (d.z < 0) char.rotation.y = Math.PI; char.updateMatrixWorld(true); } }
  char.traverse(o => { if (o.isBone) { bones.push(o); bind.push([o.quaternion.clone(), o.position.clone()]); } });
  ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'pelvis', 'clavicle_l', 'clavicle_r'].forEach(n => B[n] = find(n));
  for (const sd of ['l', 'r']) LEG[sd] = { upper: find('thigh_' + sd), lower: find('calf_' + sd), hand: find('foot_' + sd) };
  char.updateMatrixWorld(true);
  for (const sd of ['l', 'r']) {
    const h = { side: sd, upper: find('upperarm_' + sd), lower: find('lowerarm_' + sd), hand: find('hand_' + sd), clav: find('clavicle_' + sd),
      index: find('index_01_' + sd), middle: find('middle_01_' + sd), pinky: find('pinky_01_' + sd), fingers: [], palm: new V() };
    const inv = new THREE.Matrix4().copy(h.hand.matrixWorld).invert(), loc = b => wp(b, new V()).applyMatrix4(inv);
    const kI = loc(h.index), kM = loc(h.middle), kP = loc(h.pinky);
    h.palm.crossVectors(kM.clone().normalize(), kI.clone().sub(kP)).normalize();
    ['index', 'middle', 'ring', 'pinky', 'thumb'].forEach((f, fi) => {
      for (let j = 1; j <= 3; j++) { const b = find(`${f}_0${j}_${sd}`); if (!b) continue;
        h.fingers.push({ b, fi, j, thumb: f === 'thumb', bindQ: b.quaternion.clone(), axis: new V(), axisN: new V() }); }
    });
    H[sd] = h;
  }
  mixer = new THREE.AnimationMixer(char);
  for (const c of gltf.animations) acts[c.name] = mixer.clipAction(c);
  acts.reposo.play(); mixer.update(0.5); char.updateMatrixWorld(true);
  for (const sd of ['l', 'r']) {   // la palma mira hacia donde se cierra el pulgar del clip de reposo
    const h = H[sd], inv = new THREE.Matrix4().copy(h.hand.matrixWorld).invert();
    const th = wp(h.fingers.find(f => f.thumb && f.j === 3).b, new V()).applyMatrix4(inv), kM = wp(h.middle, new V()).applyMatrix4(inv);
    if (th.sub(kM.multiplyScalar(0.6)).dot(h.palm) < 0) h.palm.negate();
  }
  resetBind(); char.updateMatrixWorld(true);   // ejes de flexión desde la pose de enlace
  for (const sd of ['l', 'r']) {
    const h = H[sd]; palmNormal(h, tF);
    for (const f of h.fingers) {
      const child = f.b.children.find(c => c.isBone);
      wp(f.b, tA); if (child) wp(child, tB).sub(tA); else { f.b.getWorldQuaternion(tq); tB.set(0, 1, 0).applyQuaternion(tq); }
      tB.normalize(); tC.crossVectors(tB, tF); if (tC.lengthSq() < 1e-6) tC.set(1, 0, 0);
      f.b.getWorldQuaternion(tq); tq.invert(); f.axis.copy(tC.normalize()).applyQuaternion(tq); f.axisN.copy(tF).applyQuaternion(tq);
    }
  }
  mixer.update(0); char.updateMatrixWorld(true);
  B.head.getWorldQuaternion(tq); headFwdLocal.set(0, 0, 1).applyQuaternion(tq.invert());
  ready = true; if (typeof buildSword === 'function') buildSword();
}, e => { $('estado').textContent = 'Error al cargar: ' + e.message; console.error(e); });

/* ---------- IK de dos huesos y mano ---------- */
const elbow = new V(), pn = new V();
function solveArm(h, T, Pole, w) {
  wp(h.upper, tA); wp(h.lower, tB); wp(h.hand, tD);
  const l1 = tA.distanceTo(tB), l2 = tB.distanceTo(tD);
  tE.subVectors(T, tA); let d = tE.length(); d = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  tE.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  tF.subVectors(Pole, tA); tF.addScaledVector(tE, -tF.dot(tE)).normalize();
  elbow.copy(tA).addScaledVector(tE, a).addScaledVector(tF, hh);
  aim(h.upper, h.lower, tG.subVectors(elbow, tA), w);
  wp(h.lower, tB); tG.subVectors(T, tB); aim(h.lower, h.hand, tG, w);
}
function orientHand(h, nUp, dFwd, w) {
  palmNormal(h, pn); tq.setFromUnitVectors(pn, tG.copy(nUp).normalize()); if (w < 1) tq.slerp(tq3.identity(), 1 - w); rotWorld(h.hand, tq);
  wp(h.hand, tA); wp(h.middle, tB); tB.sub(tA); palmNormal(h, pn); tB.addScaledVector(pn, -tB.dot(pn)).normalize();
  tC.copy(dFwd).addScaledVector(pn, -dFwd.dot(pn)); if (tC.lengthSq() < 1e-8) return; tC.normalize();
  tq.setFromUnitVectors(tB, tC); if (w < 1) tq.slerp(tq3.identity(), 1 - w); rotWorld(h.hand, tq);
}
const REL = [0.22, 0.40, 0.30], FIST = [1.35, 1.65, 1.15];
// dedos desde la pose de enlace: c1..c3 = flexión base de cada falange (rad), spread = abanico, point = 0 normal … 1 (índice y corazón estirados, anular y meñique cerrados), th = pulgar (0 relajado, 1 recogido, <0 abierto)
function poseFingers2(h, c1, c2, c3, spread, point, th) {
  const sg = h.side === 'l' ? 1 : -1;
  for (const f of h.fingers) {
    const jj = f.j - 1; let ang;
    if (f.thumb) ang = [0.30, 0.22, 0.12][jj] * (1 - th) + th * [0.55, 0.85, 0.7][jj] + (th < 0 ? th * [0.2, 0.1, 0.1][jj] : 0);
    else {
      const base = (jj === 0 ? c1 : jj === 1 ? c2 : c3) + f.fi * 0.05 * (jj === 0 ? 1.2 : 0.6);
      const pt = f.fi < 2 ? -point * base : point * Math.max(0, FIST[jj] - base);
      ang = base + pt;
    }
    qR.setFromAxisAngle(f.axis, ang); tq.copy(f.bindQ);
    if (f.j === 1) { qS.setFromAxisAngle(f.axisN, sg * (f.thumb ? 0 : spread * [-0.03, 0.0, 0.025, 0.05][f.fi])); tq.multiply(qS); }
    tq.multiply(qR); f.b.quaternion.copy(tq);
  }
  h.hand.updateMatrixWorld(true);
}
function lookNoRoll(bone, part, yd, pd, fwdW, leftW) {
  B.head.getWorldQuaternion(tq); tA.copy(headFwdLocal).applyQuaternion(tq).normalize();
  const yf = Math.atan2(tA.dot(leftW), tA.dot(fwdW)); let dy = yd - yf; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  tq.setFromAxisAngle(UP, dy * part); rotWorld(bone, tq);
  B.head.getWorldQuaternion(tq); tA.copy(headFwdLocal).applyQuaternion(tq).normalize();
  const pf = Math.asin(Math.max(-1, Math.min(1, tA.y)));
  tD.crossVectors(tA, UP); if (tD.lengthSq() < 1e-8) return; tD.normalize();
  tq.setFromAxisAngle(tD, (pd - pf) * part); rotWorld(bone, tq);
}

/* ---------- canales de control (los rellena la coreografía) ---------- */
const CH = { Lp: 0, Ln: 3, Ld: 6, Rp: 9, Rn: 12, Rd: 15, Lf: 18, Rf: 24, yaw: 30, pitch: 31, roll: 32, dip: 33, shx: 34, shz: 35, step: 36, look: 37, hip: 38, gaze: 39, wide: 40 };
const NCH = 41;
const fT = new V(), lT = new V(), fwdW = new V(), leftW = new V(), chestP = new V(), nW = new V(), dW = new V(), tgtW = new V(), poleW = new V(), pelO = new V();
const footO = { l: new V(), r: new V() }, footT = { l: new V(), r: new V() }, footQ = { l: new Q(), r: new Q() };
const PF = { l: { c: new V(), n: new V(), f: new V() }, r: { c: new V(), n: new V(), f: new V() } };
const lookP = new V();
let LEAD = 'l';
function frm(out, c, i) { return out.set(0, 0, 0).addScaledVector(fT, c[i]).addScaledVector(lT, c[i + 1]).addScaledVector(UP, c[i + 2]); }
function palmFrame(h, o) {
  wp(h.hand, tA); wp(h.middle, tB); wp(h.index, tC); wp(h.pinky, tD);
  o.c.copy(tA).add(tB).add(tC).add(tD).multiplyScalar(0.25);
  palmNormal(h, o.n); o.f.subVectors(tB, tA); o.f.addScaledVector(o.n, -o.f.dot(o.n)).normalize(); return o;
}
// aplica el vector de control c (Float32Array NCH) al esqueleto. t = tiempo del clip de reposo
function applyCtl(c, t) {
  resetBind();
  acts.reposo.time = t % acts.reposo.getClip().duration; mixer.update(0);
  pivot.updateMatrixWorld(true);
  pivot.getWorldQuaternion(tq); fwdW.set(0, 0, 1).applyQuaternion(tq); leftW.crossVectors(UP, fwdW);
  const hipY = c[CH.hip], yawT = c[CH.yaw];
  // --- estado original de pies y pelvis
  wp(B.pelvis, pelO);
  for (const sd of ['l', 'r']) { wp(LEG[sd].hand, footO[sd]); LEG[sd].hand.getWorldQuaternion(footQ[sd]); }
  const avMed = (tA.subVectors(footO.l, pelO).dot(fwdW) + tB.subVectors(footO.r, pelO).dot(fwdW)) / 2;
  let subir = 0;
  for (const sd of ['l', 'r']) {
    const g = LEG[sd], s = sd === 'l' ? 1 : -1, mediaSep = 0.105 + c[CH.wide];
    const lat = tE.subVectors(footO[sd], pelO).dot(leftW), av = tE.dot(fwdW);
    footT[sd].copy(footO[sd]).addScaledVector(leftW, s * mediaSep - lat).addScaledVector(fwdW, avMed + s * 0.015 - av);
    if (sd === LEAD) { const st = c[CH.step]; footT[sd].addScaledVector(fwdW, st); footT[sd].y += Math.max(0, 0.12 * Math.sin(Math.min(1, Math.abs(st) / 0.45) * Math.PI)); }
    wp(g.upper, tA); wp(g.lower, tB); wp(g.hand, tC);
    const reach = (tA.distanceTo(tB) + tB.distanceTo(tC)) * 0.985;
    const hx = Math.hypot(tA.x - footT[sd].x, tA.z - footT[sd].z), need = Math.sqrt(Math.max(0, reach * reach - hx * hx)) - (tA.y - footT[sd].y);
    subir = Math.max(subir, need);
  }
  // --- pelvis: elevación para no doblar rodillas, agachado (dip), transferencia de peso y giro de cadera
  B.pelvis.parent.updateMatrixWorld(true);
  tA.copy(pelO).addScaledVector(UP, Math.min(0.08, Math.max(0, subir)) - c[CH.dip]).addScaledVector(leftW, c[CH.shx]).addScaledVector(fwdW, c[CH.shz]);
  B.pelvis.position.copy(B.pelvis.parent.worldToLocal(tA)); B.pelvis.updateMatrixWorld(true);
  tq.setFromAxisAngle(UP, hipY); rotWorld(B.pelvis, tq);
  fT.copy(fwdW).applyAxisAngle(UP, hipY); lT.crossVectors(UP, fT);
  // --- tronco: erguido + inclinación, giro y ladeo repartidos por las vértebras
  wp(B.pelvis, tA); wp(B.neck_01, tB); tB.sub(tA);
  const cur = Math.atan2(tB.dot(fT), tB.dot(UP)), want = 0.035 + c[CH.pitch], d = want - cur;
  tq.setFromAxisAngle(lT, d * 0.5); rotWorld(B.spine_01, tq);
  tq.setFromAxisAngle(lT, d * 0.5); rotWorld(B.spine_02, tq);
  tq.setFromAxisAngle(fT, -c[CH.roll] * 0.5); rotWorld(B.spine_01, tq); tq.setFromAxisAngle(fT, -c[CH.roll] * 0.5); rotWorld(B.spine_02, tq);
  tq.setFromAxisAngle(UP, yawT * 0.25); rotWorld(B.spine_01, tq);
  tq.setFromAxisAngle(UP, yawT * 0.30); rotWorld(B.spine_02, tq);
  tq.setFromAxisAngle(UP, yawT * 0.45); rotWorld(B.spine_03, tq);
  // --- piernas: los pies se quedan en su sitio (IK), con la planta orientada como estaba
  for (const sd of ['l', 'r']) {
    const g = LEG[sd]; wp(g.lower, poleW).addScaledVector(fwdW, 0.6);
    solveArm(g, footT[sd], poleW, 1);
    g.hand.getWorldQuaternion(tq2); tq3.copy(tq2).invert(); tq.copy(footQ[sd]).multiply(tq3); rotWorld(g.hand, tq);
  }
  // --- brazos
  const fy = hipY + yawT; fT.copy(fwdW).applyAxisAngle(UP, fy); lT.crossVectors(UP, fT);
  wp(B.spine_03, chestP);
  for (const sd of ['l', 'r']) {
    const h = H[sd], s = sd === 'l' ? 1 : -1, o = sd === 'l' ? CH.Lp : CH.Rp;
    frm(tgtW, c, o).add(chestP);
    // hombro: la clavícula sube un poco cuando la mano está por encima
    wp(h.upper, tA); tF.subVectors(tgtW, tA);
    tq.setFromAxisAngle(fT, s * Math.max(-0.1, Math.min(0.4, tF.y * 0.35))); rotWorld(h.clav, tq);
    wp(h.upper, tA);
    poleW.copy(tA).addScaledVector(lT, s * 0.55).addScaledVector(UP, -0.35).addScaledVector(fT, -0.15);
    solveArm(h, tgtW, poleW, 1);
    frm(nW, c, o + 3); frm(dW, c, o + 6);
    orientHand(h, nW, dW, 1);
    const f = sd === 'l' ? CH.Lf : CH.Rf;
    poseFingers2(h, c[f], c[f + 1], c[f + 2], c[f + 3], c[f + 4], c[f + 5]);
  }
  // --- mirada: al objetivo (o al cielo), solo yaw/pitch
  const gz = c[CH.gaze];
  if (gz > 0) {
    lookP.copy(TGT_AIM); lookP.y += c[CH.look] * 7; lookP.z -= c[CH.look] * 2;
    if (typeof SW !== 'undefined' && SW.lookWs > 0.001) lookP.lerp(SW.lookPt, SW.lookWs);
    wp(B.head, tB); tC.subVectors(lookP, tB).normalize();
    const yd = Math.max(-1.1, Math.min(1.1, Math.atan2(tC.dot(leftW), tC.dot(fwdW)) * 0.8));
    const pd = Math.max(-0.6, Math.min(0.7, Math.asin(Math.max(-1, Math.min(1, tC.y)))));
    lookNoRoll(B.neck_01, 0.4 * gz, yd, pd, fwdW, leftW); lookNoRoll(B.head, 1.0 * gz, yd, pd, fwdW, leftW);
  }
  palmFrame(H.l, PF.l); palmFrame(H.r, PF.r);
  if (typeof SW !== 'undefined' && SW.built) swordPost();
}
