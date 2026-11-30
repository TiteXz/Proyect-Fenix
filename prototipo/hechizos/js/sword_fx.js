/* Espada imbuida (2/2): imbuido de la hoja por elemento (shader en el filo y alrededor), luz, estela, cortes de energía,
   daño al muñeco (barra de vida + números) y reacciones de impacto por elemento. */
const ELC = { fuego: [1, 0.5, 0.15], hielo: [0.5, 0.8, 1], rayo: [0.55, 0.7, 1], tierra: [0.8, 0.6, 0.35], aire: [0.85, 0.95, 1], luz: [1, 0.85, 0.5], sombra: [0.6, 0.2, 1] };
const SHELL_CODE = {
  fuego: `float n = fbm(vec3(vWp*11. - vec3(0., uTime*3.2, 0.))); float nv = abs(dot(normalize(vN), normalize(cameraPosition - vWp))); float d = smoothstep(.38, .85, n*1.25 + (1.-nv)*.3) * m;
    gl_FragColor = vec4(bb(d*.58) * 1.0 * uInt, 0.);`,
  hielo: `float c = smoothstep(.42, .62, vn(vWp*34.)*.6 + fbm(vWp*14.)*.5); float nv = abs(dot(normalize(vN), normalize(cameraPosition - vWp))); float fr = pow(1.-nv, 2.);
    vec3 col = mix(vec3(.45,.75,1.), vec3(.95,.99,1.), c) * (.35 + c*.9 + fr*.7) + vec3(.6,.9,1.) * pow(vn(vWp*70.), 16.) * 3.; float a = clamp((c*.85 + fr*.3) * m, 0., 1.) * uInt;
    gl_FragColor = vec4(col * a * 1.2, a);`,
  rayo: `float nv = abs(dot(normalize(vN), normalize(cameraPosition - vWp))); float fr = pow(1.-nv, 2.); float ln = smoothstep(.12, 0., abs(fbm(vWp*20. + vec3(0.,0.,uTime*30.))-.5)) + smoothstep(.06, 0., abs(vn(vec3(vUv.y*40. - uTime*50., vUv.x*8., 3.))-.5))*.6;
    float fl = .6 + .4*sin(uTime*90.); gl_FragColor = vec4((vec3(.35,.55,1.) * (fr*.7 + .12) + vec3(.8,.9,1.) * ln * 1.7) * m * fl * uInt, 0.);`,
  tierra: `float n = fbm(vec3(vWp*26.)); float a = smoothstep(.38, .55, n + .12) * m * uInt; vec3 base = mix(vec3(.16,.115,.08), vec3(.42,.33,.24), vn(vWp*60.)); float cr = smoothstep(.04, 0., abs(fbm(vWp*40.)-.5));
    vec3 col = base * (.55 + .5*max(dot(normalize(vN), uLd), 0.)) + vec3(1.,.4,.1) * cr * .25; gl_FragColor = vec4(col * a, a);`,
  aire: `float ang = vUv.x*6.2832; float bands = sin(ang*3. + vUv.y*46. - uTime*20.) * .5 + .5; float w = smoothstep(.62, 1., bands) * (.5 + fbm(vec3(ang, vUv.y*10., uTime*3.)));
    float nv = abs(dot(normalize(vN), normalize(cameraPosition - vWp))); gl_FragColor = vec4(vec3(.8,.92,1.) * (w*1.1 + pow(1.-nv, 2.)*.25) * m * uInt, 0.);`,
  luz: `float nv = abs(dot(normalize(vN), normalize(cameraPosition - vWp))); float fr = pow(1.-nv, 1.5); float p = .75 + .25*sin(uTime*9. - vUv.y*8.) + fbm(vWp*12. + vec3(uTime))*.3;
    gl_FragColor = vec4(mix(vec3(1., .72, .3), vec3(1., .96, .8), nv) * (fr*3.0 + 1.0) * p * m * uInt, 0.);`,
  sombra: `float n = fbm(vec3(vWp*9. - vec3(0., uTime*1.6, 0.))); float nv = abs(dot(normalize(vN), normalize(cameraPosition - vWp))); float fr = pow(1.-nv, 2.); float a = smoothstep(.3, .65, n + fr*.3) * m * uInt;
    gl_FragColor = vec4(vec3(.55,.12,1.4) * fr * a * 1.3 + vec3(.01,.0,.02) * a, clamp(a*.95, 0., 1.));`,
};
const SHELL_R = { fuego: 0.026, hielo: 0.006, rayo: 0.014, tierra: 0.009, aire: 0.03, luz: 0.02, sombra: 0.02 };
const _shell = {};
function shellMat(el) {
  if (_shell[el]) return _shell[el];
  return (_shell[el] = new THREE.ShaderMaterial({ uniforms: Object.assign({ uProg: { value: 0 }, uInt: { value: 1 }, uR: { value: SHELL_R[el] } }, FXU),
    vertexShader: 'uniform float uR; varying vec3 vWp; varying vec3 vN; varying vec2 vUv; void main(){ vec4 w = modelMatrix * vec4(position + normal * uR, 1.); vWp = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uProg, uInt; uniform vec3 uLd; varying vec3 vWp; varying vec3 vN; varying vec2 vUv; ${GLSL_NOISE}
      void main(){ float m = smoothstep(uProg + .02, uProg - .1, vUv.y) + .0; m += exp(-pow((vUv.y - uProg) * 14., 2.)) * step(vUv.y, uProg + .06) * .8; m = clamp(m, 0., 1.); if (m < .01) discard; ${SHELL_CODE[el]} }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
}
function elSpark(el, x, y, z, vx, vy, vz) {
  switch (el) {
    case 'fuego': flameP.emit(x, y, z, vx * 0.3, 0.8 + rnd() * 1.0, vz * 0.3, rr(0.25, 0.5), 0.07, 0.025, 0.65, 1, 1, 0.85, 1.4, 3, 0, 0, 1.2); if (rnd() < 0.35) emberP.emit(x, y, z, vx * 0.4 + (rnd() - .5), 0.6 + rnd() * 1.5, vz * 0.4 + (rnd() - .5), rr(0.5, 1.1), 0.02, 0.008, 1.5, 1, 1, 1, 0.5, -0.8, 0, 0, 2); break;
    case 'hielo': smokeP.emit(x, y, z, vx * 0.3, rr(-0.4, 0.2), vz * 0.3, rr(0.5, 0.9), 0.04, 0.14, 0.85, 0.95, 1, 0.16, 1, -0.2, rr(-1, 1), 0, 0.3, 0); if (rnd() < 0.5) glowP.emit(x, y, z, vx * 0.3, rr(-0.8, 0.2), vz * 0.3, rr(0.4, 0.9), 0.02, 0.008, 0.7, 1.1, 1.7, 1, 1, -1, 0, 0, 0); break;
    case 'rayo': streakP.emit(x, y, z, vx + (rnd() - .5) * 3, vy + (rnd() - .5) * 3, vz + (rnd() - .5) * 3, rr(0.12, 0.3), 0.018, 0.01, 0.9, 1.3, 3.2, 1, 0.5, -8, 0, 0, 0, 0.03); break;
    case 'tierra': smokeP.emit(x, y, z, vx * 0.3 + (rnd() - .5) * 0.4, rr(-0.5, 0.3), vz * 0.3, rr(0.6, 1.1), 0.05, 0.2, 0.62, 0.5, 0.36, 0.22, 1.2, 0.3, rr(-1, 1), 0, 0.2, 0); if (rnd() < 0.25) { randQuat(_tq); rockSmall.spawn(x, y, z, vx * 0.3, rr(0, 1), vz * 0.3, _tq.x, _tq.y, _tq.z, _tq.w, rr(-8, 8), rr(-8, 8), rr(-8, 8), 0.02, 0.02, 0.02, 0, rr(1.5, 2.5), 0, 0.5, 0.35, -14, 0.4, 0.55, 0.5, 0.45); } break;
    case 'aire': streakP.emit(x, y, z, vx * 0.5 + (rnd() - .5) * 2, vy * 0.5 + (rnd() - .5) * 2, vz * 0.5 + (rnd() - .5) * 2, rr(0.25, 0.45), 0.02, 0.012, 0.85, 0.95, 1, 0.5, 0.5, 0, 0, 0, 0, 0.05); break;
    case 'luz': glowP.emit(x, y, z, (rnd() - .5) * 0.5, rr(0.3, 1.2), (rnd() - .5) * 0.5, rr(0.5, 1.1), 0.025, 0.01, 1.2, 0.85, 0.4, 1, 0.8, 0, 0, 0, 0); break;
    case 'sombra': if (rnd() < 0.5) smokeP.emit(x, y, z, (rnd() - .5) * 0.4, rr(0.2, 0.9), (rnd() - .5) * 0.4, rr(0.7, 1.3), 0.04, 0.16, 0.035, 0.02, 0.06, 0.3, 0.8, 0.4, rr(-1, 1), 0, 0.3, 0); if (rnd() < 0.3) glowP.emit(x, y, z, (rnd() - .5) * 0.5, rnd() * 0.6, (rnd() - .5) * 0.5, rr(0.3, 0.7), 0.02, 0.008, 0.5, 0.12, 1.2, 1, 0.6, 0, 0, 0, 0); break;
  }
}
/* ---------- corte de energía (media luna) ---------- */
const CRE_CODE = {
  fuego: `float n = fbm(vec3(vWp*3.2 + vec3(0.,0.,uTime*-7.))); float t = (.3+lead)*(.5+n*.9)*tip; gl_FragColor = vec4(bb(t*.95)*1.3*uInt*vW, 0.);`,
  hielo: `float n = vn(vWp*24.); vec3 col = mix(vec3(.4,.72,1.), vec3(.95,.99,1.), lead) * (lead*1.8 + .25*n + .1) * tip; gl_FragColor = vec4(col * uInt * vW, 0.);`,
  rayo: `float ln = smoothstep(.1, 0., abs(fbm(vWp*7. + vec3(0., 0., uTime*9.))-.5)); vec3 col = vec3(.5,.7,1.) * (lead*1.3 + ln*2.6) * tip + vec3(1.) * ln * lead * 2.; gl_FragColor = vec4(col * uInt * vW, 0.);`,
  tierra: `float n = fbm(vWp*5.); float a = smoothstep(.0, .4, lead + n*.5) * tip * uInt * vW; vec3 col = vec3(.4,.3,.19) * (.55 + .9*n) + vec3(.4,.3,.18) * lead * .7; gl_FragColor = vec4(col * a, a);`,
  aire: `float s = vn(vec3(vU*9., vV*3., uTime*10.)); vec3 col = vec3(.85,.95,1.) * (lead*.9 + smoothstep(.45,.9,s)*.8) * tip * .85; gl_FragColor = vec4(col * uInt * vW, 0.);`,
  luz: `vec3 col = mix(vec3(1.,.7,.3), vec3(1.,.97,.85), lead) * (lead*2. + .35) * tip; gl_FragColor = vec4(col * uInt * vW, 0.);`,
  sombra: `float n = fbm(vWp*4. + vec3(0.,0.,uTime*-3.)); float a = smoothstep(0., .5, lead + .3*n) * tip * .92 * uInt * vW; vec3 col = vec3(.55,.12,1.4) * pow(lead, 2.5) * 1.4 * uInt * vW;
    gl_FragColor = vec4(col + vec3(.015,0.,.03)*a, a);`,
};
const _cre = {};
function creMat(el) {
  if (_cre[el]) return _cre[el];
  return (_cre[el] = new THREE.ShaderMaterial({ uniforms: Object.assign({ uInt: { value: 1 } }, FXU),
    vertexShader: 'attribute vec3 aUV; varying vec3 vWp; varying float vU; varying float vV; varying float vW; void main(){ vU = aUV.x; vV = aUV.y; vW = aUV.z; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uInt; varying vec3 vWp; varying float vU; varying float vV; varying float vW; ${GLSL_NOISE}
      void main(){ float tip = 1. - vU*vU; tip = pow(max(tip, 0.), 0.8); float lead = pow(1. - vV, 2.2); ${CRE_CODE[el]} }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
}
function creGeo() {
  const N = 28, pos = [], uv = [], idx = [], PM = 1.15;
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k <= N; k++) {
    const u = k / N * 2 - 1, ph = u * PM, R = 1.0, th = 0.5 * (1 - u * u);
    const ox = Math.sin(ph) * R, oz = Math.cos(ph) * R - R, ix = ox, iz = oz - th;
    const w = pass === 0 ? 1 : 0.55;
    const P = (x, z) => pass === 0 ? [x, 0, z] : [0, x, z];
    pos.push(...P(ox, oz), ...P(ix, iz)); uv.push(u, 0, w, u, 1, w);
  }
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < N; k++) { const b = pass * (N + 1) * 2 + k * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 3)); g.setIndex(idx); return g;
}
const CRES = [];
const swoosh = { n: 18, pos: null, mesh: null, hist: [], t: 0, on: false };
const SWM = { mode: false, t: 0, hitQ: [], numbers: [], resetT: -1, rx: { el: '', t: -1 }, lastDmg: 0, total: 0, swInt: 0 };
(function initCres() {
  const g = creGeo();
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(g, creMat('fuego')); m.visible = false; m.frustumCulled = false; m.renderOrder = 5; scene.add(m); CRES.push({ mesh: m, on: false, age: 0, v: new V(), idx: 0, el: 'fuego', fade: 1 }); }
  // estela de la hoja: tira de cuadriláteros entre la punta y el centro
  const N = swoosh.n, pos = new Float32Array(N * 2 * 3), uv = new Float32Array(N * 2 * 2), idx = [];
  for (let i = 0; i < N; i++) { uv.set([i / (N - 1), 0, i / (N - 1), 1], i * 4); if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  swoosh.pos = pos; swoosh.mat = new THREE.ShaderMaterial({ uniforms: { uCol: { value: new V(1, 1, 1) }, uInt: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 uCol; uniform float uInt; varying vec2 vUv; void main(){ float a = pow(vUv.x, 1.5) * (1. - vUv.y*.55) * uInt; gl_FragColor = vec4(uCol * a * 0.55, 0.); }', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  swoosh.mesh = new THREE.Mesh(geo, swoosh.mat); swoosh.mesh.frustumCulled = false; swoosh.mesh.renderOrder = 5; swoosh.mesh.visible = false; scene.add(swoosh.mesh);
  for (let i = 0; i < N; i++) swoosh.hist.push([new V(), new V()]);
  SWG.shell = new THREE.Mesh(shellGeo(), shellMat('fuego')); SWG.shell.frustumCulled = false; SWG.shell.renderOrder = 4; SWG.shell.visible = false;
})();
function attachShell() { if (SWG.shell.parent !== SWG.sword) SWG.sword.add(SWG.shell); }
const _cb = new THREE.Matrix4(), _cx = new V(), _cy = new V(), _cz = new V();
function spawnCrescent(idx, roll, el) {
  const c = CRES.find(q => !q.on); if (!c) return;
  c.on = true; c.age = 0; c.idx = idx; c.el = el; c.fade = 1; c.mesh.material = creMat(el);
  c.mesh.position.copy(SW.tip).lerp(SW.mid, 0.5); c.mesh.position.y = Math.max(0.7, c.mesh.position.y);
  _cz.copy(TGT_AIM).sub(c.mesh.position); _cz.y *= 0.3; _cz.normalize(); c.v.copy(_cz).multiplyScalar(19);
  _cx.crossVectors(UP, _cz).normalize().applyAxisAngle(_cz, roll); _cy.crossVectors(_cz, _cx).normalize(); c.mesh.quaternion.setFromRotationMatrix(_cb.makeBasis(_cx, _cy, _cz));
  c.mesh.scale.setScalar(0.55); c.mesh.visible = true; c.hit = false; SW.cuts++; SWM.total++;
}
const DMGV = [20, 25, 35];
function swordImpact(el, idx, x, y, z) {
  const col = _col.setRGB(ELC[el][0], ELC[el][1], ELC[el][2]); const dmg = DMGV[idx]; SW.hp = Math.max(0, SW.hp - dmg); SWM.lastDmg = dmg;
  SWM.numbers.push({ t: 0, x: x + rr(-0.25, 0.25), y: y + 0.5, z: z - 0.2, txt: '-' + dmg, col: '#' + col.getHexString(), big: idx === 2 });
  if (SWM.numbers.length > 8) SWM.numbers.shift();
  SWM.rx.el = el; SWM.rx.t = 0;
  const big = idx === 2, k = big ? 1.5 : 1;
  switch (el) {
    case 'fuego': for (let i = 0, n = cnt(16 * k); i < n; i++) { _v1.set(rnd() - .5, rnd() * 0.6, rnd() - .5).normalize(); const s = rr(1.5, 4); flameP.emit(x, y, z, _v1.x * s, _v1.y * s + 1, _v1.z * s, rr(0.4, 0.8), 0.22, 0.08, 0.7, 1, 1, 0.9, 1.3, 3, 0, 0, 1.2); }
      for (let i = 0, n = cnt(22 * k); i < n; i++) { _v1.set(rnd() - .5, rnd() * 0.8, rnd() - .5).normalize(); const s = rr(2, 7); emberP.emit(x, y, z, _v1.x * s, _v1.y * s + 1.5, _v1.z * s, rr(0.8, 1.8), 0.03, 0.01, 1.6, 1, 1, 1, 0.5, -5, 0, 0, 2); }
      for (let i = 0, n = cnt(3); i < n; i++) smokeP.emit(x, y, z, (rnd() - .5), 1, (rnd() - .5), rr(1.5, 2.4), 0.3, 1.0, 0.09, 0.085, 0.08, 0.6, 1, 0.5, 0.3, 0.6, 0.3, 0);
      ringP.emit(x, y, z - 0.1, 0, 0, 0, 0.4, 0.3, 2.0, 1, 1, 1, 0.7, 0, 0, 0, 0, 0); hitCol.setRGB(1, 0.36, 0.08); dummyHit(0.5 * k, 0, 1, hitCol, 0.1); setLightRGB(0, x, y, z - 0.6, 1, 0.5, 0.18, 14 * k); break;
    case 'hielo': iceBurst(x, y, z, Math.round(14 * k), 6); for (let i = 0; i < 2; i++) { const a = rnd() * 6.28; spawnCrystal(Math.cos(a) * 0.5, TGT.z + Math.sin(a) * 0.4, rr(0.5, 1.0) * k, rr(0.14, 0.22), 0, rr(0.15, 0.4), a); }
      glowP.emit(x, y, z, 0, 0, 0, 0.2, 0.9, 1.3, 0.8, 1.4, 2.2, 1, 0, 0, 0, 0, 0); hitCol.setRGB(0.35, 0.6, 1); dummyHit(0.4 * k, 0, 1, hitCol, 0.18); setLightRGB(0, x, y, z - 0.6, 0.5, 0.78, 1, 10 * k); break;
    case 'rayo': rayoHit(1, x, y, z, big); addLine(x, y + 0.5, z - 0.1, x + rr(-0.8, 0.8), y + rr(-0.5, 0.4), z + rr(-0.3, 0.3), 4, 0.25, 0.06, 1.4, 0.12, 0); addLine(x, y, z - 0.1, x + rr(-0.8, 0.8), 0.1, z + rr(-0.3, 0.3), 4, 0.25, 0.05, 1.3, 0.12, 0);
      hitCol.setRGB(0.5, 0.7, 1); dummyHit(0.4 * k, rr(-0.4, 0.4), 1, hitCol, 0); GRADE.flash = Math.max(GRADE.flash, 0.05); setLightRGB(0, x, y + 0.5, z - 0.8, 0.55, 0.7, 1, 30 * k); break;
    case 'tierra': dust(x, z - 0.3, 6, true); chips(x, z - 0.3, Math.round(8 * k), 6); randQuat(_tq); rockBig.spawn(x + rr(-0.4, 0.4), -0.3, z - 0.4, 0, 3.5, -0.8, _tq.x, _tq.y, _tq.z, _tq.w, 2, 2, 2, 0.28 * k, 0.26 * k, 0.28 * k, 0, 4, 0, 0.55, 0.3, -17, 0.7, 0.8, 0.78, 0.76);
      hitCol.setRGB(0.3, 0.2, 0.1); dummyHit(0.9 * k, 0, 1, hitCol, 0); break;
    case 'aire': ringP.emit(x, y, z - 0.2, 0, 0, 0, 0.45, 0.3, 3.2, 1, 1, 1, 0.9, 0, 0, 0, 0, 0); for (let i = 0, n = cnt(8 * k); i < n; i++) { const a = rnd() * 6.28, s = rr(2, 6); leafP.emit(x, rr(0.3, 1.4), z - 0.2, Math.cos(a) * s, rr(1, 3), Math.sin(a) * s, rr(1.2, 2.2), 0.055, 0.055, 0.34, 0.5, 0.14, 1, 0.8, -3, rr(-8, 8), rnd() * 6, 0); }
      dust(x, z - 0.3, 4, false); hitCol.setRGB(0.4, 0.4, 0.4); dummyHit(1.3 * k, 0.5, 1, hitCol, 0); break;
    case 'luz': starP.emit(x, y, z - 0.3, 0, 0, 0, 0.35, 1.2 * k, 1.7 * k, 1.3, 1, 0.5, 1, 0, 0, 0, 0, 0); for (let i = 0, n = cnt(24 * k); i < n; i++) { _v1.set(rnd() - .5, rnd() - .2, rnd() - .5).normalize(); const s = rr(1, 4); glowP.emit(x, y, z - 0.3, _v1.x * s, _v1.y * s, _v1.z * s, rr(0.5, 1.1), 0.03, 0.01, 1.5, 1.1, 0.5, 1, 1, 0, 0, 0, 0); }
      hitCol.setRGB(1, 0.85, 0.5); dummyHit(0.3 * k, 0, 1, hitCol, 0.25); setLightRGB(0, x, y, z - 0.8, 1, 0.86, 0.55, 18 * k); break;
    case 'sombra': darkSmoke(x, y, z - 0.3, 8, 3); for (let i = 0, n = cnt(20); i < n; i++) { _v1.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); const s = rr(1, 4); glowP.emit(x, y, z - 0.3, _v1.x * s, _v1.y * s, _v1.z * s, rr(0.4, 0.9), 0.03, 0.01, 0.5, 0.12, 1.4, 1, 1.5, 0, 0, 0, 0); }
      ringP.emit(x, y, z - 0.2, 0, 0, 0, 0.4, 0.3, 2.4, 1, 1, 1, 0.6, 0, 0, 0, 0, 0); hitCol.setRGB(0.3, 0.05, 0.6); dummyHit(0.5 * k, 0, -1, hitCol, 0.08); break;
  }
  if (SW.hp <= 0) SWM.resetT = 0;
}
SWM.cmdBegin = function (name) { SWM.mode = true; };
SWM.event = function (n) {
  const sp = CAST.spell;
  if (n === 'grab') { /* el agarre lo resuelve la dinámica */ }
  else if (n === 'drawn') SW.drawn = true;
  else if (n === 'undrawn') { SW.imbued = null; }
  else if (n === 'ungrab') { SW.drawn = false; SW.imbued = null; }
  else if (n === 'imbuir') { SW.imbued = UIS.el; SW.imbueT = 0; SW.imbueP = 0; attachShell(); SWG.shell.material = shellMat(UIS.el); SWG.shell.visible = true; }
  else if (n === 'corte') { if (!SW.imbued) SW.imbued = null; spawnCrescent(sp.cutIdx, sp.roll, SW.imbued || UIS.el); }
};
SWM.update = function (dt, ct, casting) {
  const t = FX.t, el = SW.imbued;
  // progreso del imbuido: lo marca la mano izquierda recorriendo la hoja
  if (el) {
    SW.imbueT += dt; const sp = CAST.spell;
    if (sp && sp.name === 'imbuir') SW.imbueP = Math.max(SW.imbueP, SW.imbueSlide || 0); else if (!sp || sp.name !== 'imbuir') SW.imbueP = Math.max(SW.imbueP, 1);
    const life = 16, fade = 1 - smooth01((SW.imbueT - (life - 1.5)) / 1.5);
    if (SW.imbueT > life) { SW.imbued = null; SWG.shell.visible = false; }
    else {
      const u = shellMat(el).uniforms; u.uProg.value = SW.imbueP; u.uInt.value = Math.min(1, SW.imbueT / 0.25) * fade; SWG.shell.visible = true; SWG.shell.material = shellMat(el);
      const n = cnt(el === 'fuego' ? 3 : el === 'rayo' ? 1.5 : 1.4);
      for (let i = 0; i < n; i++) { bladePoint(rnd() * SW.imbueP, _p2, 0); elSpark(el, _p2.x + (rnd() - .5) * 0.03, _p2.y + (rnd() - .5) * 0.03, _p2.z + (rnd() - .5) * 0.03, 0, 0, 0); }
      if (el === 'rayo' && (FX.fc & 1) === 0 && SW.imbueP > 0.05) { bladePoint(rnd() * SW.imbueP, _p2, 0); _v1.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(rr(0.12, 0.3)); addLine(_p2.x, _p2.y, _p2.z, _p2.x + _v1.x, _p2.y + _v1.y, _p2.z + _v1.z, 2, 0.05, 0.012, 1.1, 0.07, 0); }
      // la espada ilumina al personaje con la luz de su elemento
      const c = ELC[el]; bladePoint(0.5, _p2, 0.0); setLightRGB(1, _p2.x, _p2.y + 0.1, _p2.z, c[0], c[1], c[2], (el === 'sombra' ? 2.5 : 5.5) * Math.min(1, SW.imbueT / 0.4) * fade * (el === 'fuego' ? flick(t, 7) : el === 'rayo' ? 0.6 + 0.4 * Math.sin(t * 80) : 1) * Math.min(1, SW.imbueP * 3 + 0.1));
      swoosh.mat.uniforms.uCol.value.set(c[0], c[1], c[2]);
    }
  } else { SWG.shell.visible = false; LIGHTS[1].i *= 0.9; swoosh.mat.uniforms.uCol.value.set(0.9, 0.95, 1); }
  // estela de la hoja mientras se tajea
  const slashing = CAST.spell && /^tajo/.test(CAST.spell.name) && CAST.t > 0.2 && CAST.t < CAST.spell.dur - 0.35;
  swoosh.on = !!slashing; swoosh.t = slashing ? Math.min(1, swoosh.t + dt * 12) : Math.max(0, swoosh.t - dt * 5);
  const h = swoosh.hist; for (let i = h.length - 1; i > 0; i--) { h[i][0].copy(h[i - 1][0]); h[i][1].copy(h[i - 1][1]); } h[0][0].copy(SW.tip); bladePoint(0.3, h[0][1], 0);
  { const P = swoosh.pos; for (let i = 0; i < h.length; i++) { const k = h.length - 1 - i; P[k * 6] = h[i][0].x; P[k * 6 + 1] = h[i][0].y; P[k * 6 + 2] = h[i][0].z; P[k * 6 + 3] = h[i][1].x; P[k * 6 + 4] = h[i][1].y; P[k * 6 + 5] = h[i][1].z; } swoosh.mesh.geometry.attributes.position.needsUpdate = true; }
  swoosh.mat.uniforms.uInt.value = swoosh.t; swoosh.mesh.visible = swoosh.t > 0.02;
  if (slashing && el && (FX.fc & 1) === 0) for (let i = 0, n = cnt(2); i < n; i++) { bladePoint(rr(0.4, 1), _p2, 0); elSpark(el, _p2.x, _p2.y, _p2.z, 0, 0, 0); }
  // cortes en vuelo
  for (const c of CRES) {
    if (!c.on) continue; c.age += dt; c.mesh.position.addScaledVector(c.v, dt);
    const gs = Math.min(1, c.age * 5); c.mesh.scale.setScalar((0.55 + 0.6 * gs) * (c.idx === 2 ? 1.15 : 1));
    if (!c.hit) {
      const n = cnt(4); for (let i = 0; i < n; i++) { _v1.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(0.9); elSpark(c.el, c.mesh.position.x + _v1.x * 1.2, c.mesh.position.y + _v1.y * 0.5, c.mesh.position.z + _v1.z * 0.5 - 0.2, 0, 0, -c.v.z * 0.1); }
      const col = ELC[c.el]; setLightRGB(0, c.mesh.position.x, c.mesh.position.y, c.mesh.position.z - 0.6, col[0], col[1], col[2], 10);
      if (c.mesh.position.z >= TGT_AIM.z - 0.35) { c.hit = true; c.fade = 1; swordImpact(c.el, c.idx, c.mesh.position.x, Math.max(0.6, c.mesh.position.y), TGT_AIM.z - 0.3); c.v.multiplyScalar(0.2); }
    } else { c.fade -= dt * 9; if (c.fade <= 0) { c.on = false; c.mesh.visible = false; continue; } }
    creMat(c.el).uniforms.uInt.value = c.hit ? Math.max(0, c.fade) : Math.min(1, c.age * 8);
  }
  // reacción persistente del muñeco y reinicio al llegar a 0
  if (SWM.rx.t >= 0) {
    SWM.rx.t += dt; const u = SWM.rx.t, e = SWM.rx.el, fo = clamp01(1 - (u - 3) / 2);
    if (e === 'fuego') dBurn.set(0, 0, 0, TGT.z, 1.2, 1, smooth01(u / 0.2) * fo, Math.max(0, 1 - u / 2.5), u);
    else if (e === 'hielo') { dFrost.set(0, TGT.z, 0, TGT.z, 2.0, smooth01(u / 0.5) * 1.1, smooth01(u / 0.2) * fo, 0, u); DUMMY.holdK = 0.18 * fo; }
    else if (e === 'rayo') dIon.set(0, 0, 0, TGT.z, 1.4, 1, smooth01(u / 0.1) * fo, Math.max(0, 1 - u / 1.8), u);
    else if (e === 'tierra') dCrack.set(0, TGT.z, 0, TGT.z + 0.01, 1.8, smooth01(u / 0.4), smooth01(u / 0.15) * fo, 0, u);
    else if (e === 'luz') DUMMY.holdK = 0.25 * fo;
    else if (e === 'sombra') { DUMMY.dark = smooth01(u / 0.3) * fo * 0.8; dStain.set(0, 0, 0, TGT.z, 1.6, smooth01(u / 0.6), smooth01(u / 0.3) * fo, 0, u); }
    if (u > 5) SWM.rx.t = -1;
    LIGHTS[0].i *= 0.86;
  }
  if (SWM.resetT >= 0) { SWM.resetT += dt; if (SWM.resetT > 0.9) { SW.hp = SW.hpMax; SWM.resetT = -1; SWM.numbers.push({ t: 0, x: 0, y: 2.3, z: TGT.z, txt: '¡Reinicio!', col: '#ffffff', big: true }); DUMMY.vz += 2; } }
  for (let i = SWM.numbers.length - 1; i >= 0; i--) { SWM.numbers[i].t += dt; if (SWM.numbers[i].t > 1.3) SWM.numbers.splice(i, 1); }
  if (el === 'rayo' || LNs.cnt > 0) lightningUpdate();
};
SWM.busy = function () { return CRES.some(c => c.on) || SWM.rx.t >= 0 && SWM.rx.t < 4 || !!(CAST.spell); };
SWM.reset = function () { for (const c of CRES) { c.on = false; c.mesh.visible = false; } SWM.numbers.length = 0; SWM.rx.t = -1; swoosh.t = 0; swoosh.mesh.visible = false; };
function swordSnapSheathe() { SW.drawn = false; SW.imbued = null; SW.attached = false; SW.pullS = 0; SW.lookW = 0; if (SWG.shell) SWG.shell.visible = false; SWM.reset(); }
