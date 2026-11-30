/* Bucle (paso fijo 60 Hz + render interpolado), interfaz y API de pruebas. */
const ELEMENTOS = [['fuego', 'Fuego'], ['rayo', 'Rayo'], ['hielo', 'Hielo'], ['tierra', 'Tierra'], ['aire', 'Aire'], ['luz', 'Luz'], ['sombra', 'Sombra']];
const FORMAS = { fuego: ['Bola de fuego', 'Pilar de llamas'], rayo: ['Rayo del cielo', 'Cadena'], hielo: ['Lanza de hielo', 'Cristales'], tierra: ['Línea de rocas', 'Erupción'],
  aire: ['Tornado', 'Ráfaga'], luz: ['Columna sagrada', 'Haz'], sombra: ['Zarcillos', 'Vacío'] };
const CAMS = [['Hombro', [1.5, 1.85, -3.8], [0, 1.2, 6.5]], ['Lateral', [8.5, 1.6, 4.6], [0, 1.1, 4.6]], ['Frontal', [1.1, 1.55, 4.2], [0, 1.25, 0]], ['Objetivo', [-3.0, 1.55, 5.6], [0, 1.0, 9]]];
const UIS = { el: 'fuego', forma: 0, bucle: false, vel: 1, cam: 0, pausa: false };
const S = { t: 0, sinceEnd: 0, frames: 0 };

function setCam(i) {
  UIS.cam = i; const c = CAMS[i]; camera.position.set(...c[1]); controls.target.set(...c[2]); controls.update();
  document.querySelectorAll('#gCam button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
}
function cast(el, forma) {
  if (!ready) return;
  UIS.el = el; UIS.forma = forma || 0;
  const sp = SPELLS[el]; FX.reset(); dummyReset();
  CAST.spell = sp; CAST.id = el; CAST.form = UIS.forma; CAST.t = 0; CAST.evI = 0; CAST.active = true; LEAD = sp.lead; S.sinceEnd = 0;
  FX.begin(el, UIS.forma);
  syncUI();
}
function tick() {
  S.t += DT; S.frames++;
  ctlStep(DT);
  if (CAST.spell) {
    const ev = CAST.spell.ev;
    applyCtl(cur, S.t);   // esqueleto en la pose actual: anclas de las manos para los efectos
    while (CAST.evI < ev.length && CAST.t >= ev[CAST.evI][0]) FX.event(ev[CAST.evI++][1]);
    FX.update(DT, CAST.t, true);
  } else {
    FX.update(DT, 0, false);
    if (FX.busy()) S.sinceEnd = 0; else S.sinceEnd += DT;
    if (UIS.bucle && S.sinceEnd > 0.8) cast(UIS.el, UIS.forma);
  }
  dummyStep(DT);
}
function frame(alpha) {
  controls.update();
  if (ready) { applyCtl(ctlInterp(alpha), S.t - (1 - alpha) * DT); FX.sync(alpha); }
  renderFrame();
}
let acc = 0, last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000) * UIS.vel; last = now;
  if (!ready) return;
  acc += dt; let n = 0; while (acc >= DT && n < 8) { tick(); acc -= DT; n++; } if (n === 8) acc = 0;
  frame(acc / DT);
}

/* ---------- interfaz ---------- */
function mk(parent, txt, fn, extra) { const b = document.createElement('button'); b.textContent = txt; b.onclick = fn; b.setAttribute('aria-pressed', 'false'); if (extra) b.title = extra; parent.appendChild(b); return b; }
ELEMENTOS.forEach(([id, nom]) => { const b = mk($('gEl'), nom, () => { UIS.el = id; UIS.forma = 0; syncUI(); cast(id, 0); }); b.dataset.el = id; });
CAMS.forEach((c, i) => mk($('gCam'), c[0], () => setCam(i)));
function syncUI() {
  document.querySelectorAll('#gEl button').forEach(b => b.setAttribute('aria-pressed', b.dataset.el === UIS.el));
  const g = $('gForma'); while (g.children.length > 1) g.removeChild(g.lastChild);
  FORMAS[UIS.el].forEach((n, i) => { const b = mk(g, n, () => cast(UIS.el, i)); b.dataset.f = i; b.setAttribute('aria-pressed', i === UIS.forma); });
}
$('bLanzar').onclick = () => cast(UIS.el, UIS.forma); $('fab').onclick = $('bLanzar').onclick;
$('bBucle').onclick = () => { UIS.bucle = !UIS.bucle; $('bBucle').setAttribute('aria-pressed', UIS.bucle); };
$('rVel').oninput = e => { UIS.vel = +e.target.value; $('vVel').textContent = UIS.vel; };
$('sCal').onchange = e => { setQuality(e.target.value); FX.quality(); };
function panel(ver) { $('ui').classList.toggle('oculto', !ver); $('bMostrar').classList.toggle('ver', !ver); $('fab').classList.toggle('ver', !ver); try { localStorage.setItem('fenix_hechizos_panel', ver ? '1' : '0'); } catch (e) {} }
$('bOcultar').onclick = () => panel(false); $('bMostrar').onclick = () => panel(true);
addEventListener('keydown', e => {
  if (e.target && /INPUT|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'h' && !e.repeat) panel($('ui').classList.contains('oculto'));
  else if (k === ' ' && !(e.target && e.target.tagName === 'BUTTON')) { e.preventDefault(); cast(UIS.el, UIS.forma); }
});
try { if (localStorage.getItem('fenix_hechizos_panel') === '0') panel(false); } catch (e) {}
syncUI(); setCam(0); setQuality('alto'); resize();
const waitReady = setInterval(() => { if (ready) { clearInterval(waitReady); $('estado').textContent = 'Listo'; } }, 100);
if (!TEST) requestAnimationFrame(loop);

/* ---------- API de pruebas ---------- */
const handsInfo = () => ({ lp: PF.l.c.toArray(), rp: PF.r.c.toArray(), ln: PF.l.n.toArray(), rn: PF.r.n.toArray() });
window.__HECHIZOS__ = {
  ready: () => ready,
  cast: (el, f) => { cast(el, f || 0); return window.__HECHIZOS__.state(); },
  step(n = 1, noRender) { for (let i = 0; i < n; i++) tick(); if (!noRender) frame(1); return window.__HECHIZOS__.state(); },
  state() {
    if (!ready) return { ready };
    const ch = wp(B.spine_03, new V()), pe = wp(B.pelvis, new V()), nk = wp(B.neck_01, new V());
    return { ready, el: UIS.el, forma: UIS.forma, t: +CAST.t.toFixed(3), casting: !!CAST.spell, busy: FX.busy(), fx: FX.stats(), hands: handsInfo(), chest: ch.toArray(), pelvis: pe.toArray(),
      lean: Math.atan2(nk.clone().sub(pe).dot(new V(0, 0, 1)), nk.y - pe.y), yaw: cur[CH.yaw], ctl: Array.from(cur), light: FX.lightInfo(), frames: S.frames };
  },
  camera: (i) => { setCam(i); renderFrame(); },
  cameraAt: (x, y, z, tx, ty, tz) => { camera.position.set(x, y, z); controls.target.set(tx, ty, tz); controls.update(); },
  render: () => renderFrame(),
  quality: q => { $('sCal').value = q; setQuality(q); FX.quality(); },
  info: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length }),
  idle: () => { CAST.spell = null; cur.set(REST); },
  _dbg: () => ({ THREE, scene, camera, renderer, char, H, B, wp, FX, controls, UIS }),
};
