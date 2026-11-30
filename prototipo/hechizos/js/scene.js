/* Escena: exterior luminoso, render HDR (HalfFloat) + bloom + etalonaje ACES propio + pase de distorsión de calor. */
const $ = id => document.getElementById(id);
const TEST = new URLSearchParams(location.search).has('test');
const DT = 1 / 60;
const V = THREE.Vector3, Q = THREE.Quaternion;
const UP = new V(0, 1, 0);
const TARGET = new V(0, 0, 9);                 // poste de prácticas
const TGT_AIM = new V(0, 1.15, 9);             // punto de impacto (pecho del muñeco)

const cv = $('cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.LinearEncoding;   // el etalonaje final hace tono + sRGB
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
const controls = new THREE.OrbitControls(camera, cv);
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 1.2; controls.maxDistance = 30;

const QUAL = { alto: { n: 1, steps: 18, dist: true, shadow: 2048, bloomScale: 1 }, bajo: { n: 0.45, steps: 8, dist: false, shadow: 1024, bloomScale: 0.5 } };
let Qc = QUAL.alto;

/* cielo degradado (se mantiene por debajo del umbral de bloom) */
function skyColor(y, out) {   // y = componente vertical de la dirección; usado también por el hielo para «reflejar»
  const t = Math.max(0, Math.min(1, y)); out.setRGB(0.55 + 0.1 * (1 - t), 0.72 + 0.04 * (1 - t), 0.95 - 0.12 * (1 - t)); return out;
}
(function sky() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#4f8fd8'); gr.addColorStop(0.5, '#9cc6ee'); gr.addColorStop(0.9, '#f1e3cb');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; scene.background = t;
  scene.fog = new THREE.Fog(0xcfdde8, 25, 90);
})();
const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x7a6a48, 0.65); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d6, 1.6);
sun.position.set(-5, 8, -3); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target); sun.target.position.set(0, 0, 4);
/* luces dinámicas de los hechizos (siempre en la escena: no recompilan shaders) */
const fxL1 = new THREE.PointLight(0xffffff, 0, 14, 2), fxL2 = new THREE.PointLight(0xffffff, 0, 14, 2);
scene.add(fxL1, fxL2);

function loadTex(b64, rep, enc) {
  const t = new THREE.TextureLoader().load(b64);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (enc) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
const groundMat = new THREE.MeshStandardMaterial({ map: loadTex(TEX.suelo, 18, true), normalMap: loadTex(TEX.sueloN, 18, false), roughness: 0.95, color: 0xa89878 });
const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 64), groundMat);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

/* muñeco de prácticas: poste, travesaño y torso de paja; reacciona con sacudida y tinte */
const dummy = new THREE.Group(); dummy.position.copy(TARGET); scene.add(dummy);
const dummyPivot = new THREE.Group(); dummy.add(dummyPivot);
const woodTex = loadTex(TEX.madera, 1, true);
const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85, color: 0xcdb08a });
const strawMat = new THREE.MeshStandardMaterial({ color: 0x5e4a26, roughness: 1 });
{
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.9, 12), woodMat); post.position.y = 0.95;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8), woodMat); bar.rotation.z = Math.PI / 2; bar.position.y = 1.45;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.62, 16), strawMat); torso.position.y = 1.2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), strawMat); head.position.y = 1.78;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.14, 16), woodMat); base.position.y = 0.07;
  for (const m of [post, bar, torso, head]) { m.castShadow = true; m.receiveShadow = true; dummyPivot.add(m); }
  base.castShadow = base.receiveShadow = true; dummy.add(base);
}
const DUMMY = { shake: 0, vx: 0, vz: 0, ax: 0, az: 0, tint: new THREE.Color(0, 0, 0), tintK: 0, hold: new THREE.Color(), base: [woodMat.color.clone(), strawMat.color.clone()] };
function dummyHit(strength, dirx, dirz, col, hold) {
  DUMMY.vx += dirx * strength; DUMMY.vz += dirz * strength; DUMMY.tint.copy(col); DUMMY.tintK = 1; DUMMY.hold.copy(col);
  DUMMY.holdK = hold || 0;
}
DUMMY.holdK = 0; DUMMY.dark = 0; DUMMY.scorch = 0; DUMMY.darkCol = new THREE.Color(0.06, 0.04, 0.09);
function dummyStep(dt) {   // muelle subamortiguado
  const k = 90, c = 7;
  DUMMY.vx += (-k * DUMMY.ax - c * DUMMY.vx) * dt; DUMMY.ax += DUMMY.vx * dt;
  DUMMY.vz += (-k * DUMMY.az - c * DUMMY.vz) * dt; DUMMY.az += DUMMY.vz * dt;
  dummyPivot.rotation.set(DUMMY.az, 0, -DUMMY.ax);
  DUMMY.tintK = Math.max(DUMMY.holdK, DUMMY.tintK - dt * 1.4);
  const e = DUMMY.tintK;
  strawMat.emissive.copy(DUMMY.tint).multiplyScalar(e * 0.4); woodMat.emissive.copy(DUMMY.tint).multiplyScalar(e * 0.2);
  strawMat.color.copy(DUMMY.base[1]).lerp(DUMMY.darkCol, DUMMY.dark); woodMat.color.copy(DUMMY.base[0]).lerp(DUMMY.darkCol, DUMMY.dark);
}
function dummyReset() { DUMMY.ax = DUMMY.az = DUMMY.vx = DUMMY.vz = 0; DUMMY.tintK = DUMMY.holdK = 0; DUMMY.dark = 0; DUMMY.scorch = 0; dummyStep(0); }

/* ---------- postproceso: HDR → bloom → etalonaje (exposición, distorsión, ACES, viñeta, dither) ---------- */
const isGL2 = renderer.capabilities.isWebGL2;
const rtMain = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: isGL2 ? 4 : 0 });
const composer = new THREE.EffectComposer(renderer, rtMain);
composer.addPass(new THREE.RenderPass(scene, camera));
const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.6, 1.0);
composer.addPass(bloom);
const distRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const GRADE = { exposure: 0.8, flash: 0, flashCol: new V(0.7, 0.8, 1), distK: 1 };
const grade = new THREE.ShaderPass({
  uniforms: { tDiffuse: { value: null }, tDist: { value: distRT.texture }, uExp: { value: 1 }, uFlash: { value: 0 }, uFlashCol: { value: GRADE.flashCol }, uDist: { value: 1 }, uSeed: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse, tDist; uniform float uExp, uFlash, uDist, uSeed; uniform vec3 uFlashCol; varying vec2 vUv;
    vec3 aces(vec3 x){ const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0); }
    float rnd(vec2 c){ return fract(sin(dot(c + uSeed, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = texture2D(tDist, vUv).rg * uDist;
      vec3 c = texture2D(tDiffuse, vUv + d).rgb;
      c += uFlashCol * uFlash;
      c = aces(c * uExp);
      c = pow(c, vec3(1.0 / 2.2));                     // sRGB aproximado
      vec2 q = vUv - 0.5; c *= smoothstep(0.95, 0.25, length(q * vec2(1.1, 1.0)));
      c += (rnd(vUv * 1024.0) - 0.5) / 255.0;          // dither: sin bandas en el halo
      gl_FragColor = vec4(c, 1.0); }`,
});
grade.uniforms.tDist.value = distRT.texture; grade.uniforms.uFlashCol.value = GRADE.flashCol;
grade.renderToScreen = true; composer.addPass(grade);
const distCam = camera;   // misma cámara; los objetos de distorsión están en la capa 1
let nDist = 0;            // objetos de distorsión activos (lo fija fx)
function resize() {
  const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), pr = renderer.getPixelRatio();
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  composer.setSize(w, h); bloom.resolution.set(w * Qc.bloomScale * 0.5, h * Qc.bloomScale * 0.5); bloom.setSize(w * Qc.bloomScale, h * Qc.bloomScale);
  distRT.setSize(Math.max(2, (w * pr) >> 1), Math.max(2, (h * pr) >> 1));
  if (window.FXG) FXG.setViewport(h * pr);
}
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(document.body); addEventListener('resize', resize);
const dummyBg = { v: null };
function renderFrame() {
  // 1) distorsión (capa 1) a media resolución
  if (nDist > 0 && Qc.dist) {
    const bg = scene.background, fog = scene.fog, sa = renderer.shadowMap.autoUpdate;
    scene.background = null; scene.fog = null; renderer.shadowMap.autoUpdate = false;
    camera.layers.set(1); renderer.setRenderTarget(distRT); renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(scene, camera); renderer.setRenderTarget(null);
    camera.layers.set(0); scene.background = bg; scene.fog = fog; renderer.shadowMap.autoUpdate = sa;
    grade.uniforms.uDist.value = 1;
  } else grade.uniforms.uDist.value = 0;
  grade.uniforms.uExp.value = GRADE.exposure; grade.uniforms.uFlash.value = GRADE.flash; grade.uniforms.uSeed.value = (grade.uniforms.uSeed.value + 1.37) % 97;
  composer.render();
}
function setQuality(q) {
  Qc = QUAL[q]; sun.shadow.mapSize.set(Qc.shadow, Qc.shadow);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  resize();
}
