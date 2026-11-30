/* Bucle (paso fijo 60 Hz + render interpolado), interfaz y API de pruebas. */
const ELEMENTOS = [['fuego', 'Fuego'], ['rayo', 'Rayo'], ['hielo', 'Hielo'], ['tierra', 'Tierra'], ['aire', 'Aire'], ['luz', 'Luz'], ['sombra', 'Sombra']];
const FORMAS = { fuego: ['Bola de fuego', 'Pilar de llamas'], rayo: ['Rayo del cielo', 'Cadena'], hielo: ['Lanza de hielo', 'Cristales'], tierra: ['Línea de rocas', 'Erupción'],
  aire: ['Tornado', 'Ráfaga'], luz: ['Columna sagrada', 'Haz'], sombra: ['Zarcillos', 'Vacío'] };
const CAMS = [['Hombro', [1.5, 1.85, -3.8], [0, 1.2, 6.5]], ['Lateral', [8.5, 1.6, 4.6], [0, 1.1, 4.6]], ['Frontal', [1.1, 1.55, 4.2], [0, 1.25, 0]], ['Objetivo', [-3.0, 1.55, 5.6], [0, 1.0, 9]]];
const UIS = { el: 'fuego', forma: 0, bucle: false, vel: 1, cam: 0, pausa: false, mode: 'hechizo' };
const SQ = { q: [] };
const S = { t: 0, sinceEnd: 0, frames: 0 };

function setCam(i) {
  UIS.cam = i; const c = CAMS[i]; camera.position.set(...c[1]); controls.target.set(...c[2]); controls.update();
  document.querySelectorAll('#gCam button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
}
function cast(el, forma) {
  if (!ready) return;
  setMode('hechizo', true); SQ.q.length = 0; UIS.el = el; UIS.forma = forma || 0;
  const sp = SPELLS[el]; FX.reset(); dummyReset();
  CAST.spell = sp; CAST.id = el; CAST.form = UIS.forma; CAST.t = 0; CAST.evI = 0; CAST.active = true; LEAD = sp.lead; S.sinceEnd = 0;
  FX.begin(el, UIS.forma);
  syncUI();
}
function startSword(name) {
  const sp = SWORD[name]; CAST.spell = sp; CAST.id = name; CAST.t = 0; CAST.evI = 0; CAST.active = true; LEAD = sp.lead; FX.beginSword(); S.sinceEnd = 0;
  if (name === 'envainar') { SW.imbued = null; SWG.shell.visible = false; }
}
function swordCmd(name) {
  if (!ready || !SW.built) return; setMode('espada'); const dr = SW.drawn || SQ.q.includes('desenvainar') || (CAST.spell && CAST.spell.name === 'desenvainar'), im = SW.imbued || SQ.q.includes('imbuir');
  const L = [];
  if (name === 'toggle') name = dr && !SQ.q.includes('envainar') ? 'envainar' : 'desenvainar';
  if (name === 'desenvainar') { if (!dr) L.push('desenvainar'); }
  else if (name === 'envainar') { if (dr) L.push('envainar'); }
  else if (name === 'imbuir') { if (!dr) L.push('desenvainar'); L.push('imbuir'); }
  else if (name === 'atacar') { if (!dr) L.push('desenvainar'); if (!im) L.push('imbuir'); L.push('tajo1', 'tajo2', 'tajo3'); }
  else if (name === 'secuencia') { if (!dr) L.push('desenvainar'); L.push('imbuir', 'tajo1', 'tajo2', 'tajo3'); }
  SQ.q.push(...L); syncSword();
}
function tick() {
  S.t += DT; S.frames++;
  if (SQ.q.length && (!CAST.spell || (CAST.spell.chain && CAST.t >= CAST.spell.chain))) startSword(SQ.q.shift());
  ctlStep(DT); if (SW.built) SW.lookWs += (SW.lookW - SW.lookWs) * 0.15;
  if (CAST.spell) {
    const ev = CAST.spell.ev;
    applyCtl(cur, S.t);   // esqueleto en la pose actual: anclas de las manos para los efectos
    while (CAST.evI < ev.length && CAST.t >= ev[CAST.evI][0]) FX.event(ev[CAST.evI++][1]);
    FX.update(DT, CAST.t, true);
  } else {
    if (SW.built && SW.drawn) applyCtl(cur, S.t);
    FX.update(DT, 0, false);
    if (FX.busy()) S.sinceEnd = 0; else S.sinceEnd += DT;
    if (UIS.bucle && UIS.mode === 'hechizo' && S.sinceEnd > 0.8) cast(UIS.el, UIS.forma);
  }
  if (SW.built && SW.drawn !== lastDrawn) syncSword();
  dummyStep(DT);
}
function frame(alpha) {
  controls.update();
  if (ready) { applyCtl(ctlInterp(alpha), S.t - (1 - alpha) * DT); FX.sync(alpha); }
  renderFrame(); overlay();
}
let lastDrawn = false;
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
ELEMENTOS.forEach(([id, nom]) => { const b = mk($('gEl'), nom, () => { UIS.el = id; UIS.forma = 0; syncUI(); if (UIS.mode === 'hechizo') cast(id, 0); }); b.dataset.el = id; });
[['hechizo', 'Hechizo'], ['espada', 'Espada imbuida']].forEach(([id, nom]) => { const b = mk($('gModo'), nom, () => setMode(id)); b.dataset.modo = id; });
function setMode(mo, silent) {
  if (UIS.mode !== mo && mo === 'hechizo' && SW.built) { SQ.q.length = 0; if (CAST.spell && CAST.spell.name) CAST.spell = null; swordSnapSheathe(); }
  UIS.mode = mo; document.body.classList.toggle('espada', mo === 'espada');
  document.querySelectorAll('#gModo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.modo === mo)); syncSword();
}
function syncSword() { lastDrawn = SW.drawn; const d = SW.drawn || SQ.q.includes('desenvainar'); $('bDesenv').textContent = d && !SQ.q.includes('envainar') ? 'Envainar' : 'Desenvainar'; $('bDesenv').setAttribute('aria-pressed', !!d); }
$('bDesenv').onclick = () => swordCmd('toggle'); $('bImbuir').onclick = () => swordCmd('imbuir'); $('bAtacar').onclick = () => swordCmd('atacar'); $('bSecuencia').onclick = () => swordCmd('secuencia');
CAMS.forEach((c, i) => mk($('gCam'), c[0], () => setCam(i)));
function syncUI() {
  document.querySelectorAll('#gEl button').forEach(b => b.setAttribute('aria-pressed', b.dataset.el === UIS.el));
  const g = $('gForma'); while (g.children.length > 1) g.removeChild(g.lastChild);
  FORMAS[UIS.el].forEach((n, i) => { const b = mk(g, n, () => cast(UIS.el, i)); b.dataset.f = i; b.setAttribute('aria-pressed', i === UIS.forma); });
}
$('bLanzar').onclick = () => cast(UIS.el, UIS.forma); $('fab').onclick = () => { if (UIS.mode === 'espada') swordCmd('secuencia'); else cast(UIS.el, UIS.forma); };
$('bBucle').onclick = () => { UIS.bucle = !UIS.bucle; $('bBucle').setAttribute('aria-pressed', UIS.bucle); };
$('rVel').oninput = e => { UIS.vel = +e.target.value; $('vVel').textContent = UIS.vel; };
$('sCal').onchange = e => { setQuality(e.target.value); FX.quality(); };
function panel(ver) { $('ui').classList.toggle('oculto', !ver); $('bMostrar').classList.toggle('ver', !ver); $('fab').classList.toggle('ver', !ver); try { localStorage.setItem('fenix_hechizos_panel', ver ? '1' : '0'); } catch (e) {} }
$('bOcultar').onclick = () => panel(false); $('bMostrar').onclick = () => panel(true);
addEventListener('keydown', e => {
  if (e.target && /INPUT|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'h' && !e.repeat) panel($('ui').classList.contains('oculto'));
  else if (k === ' ' && !(e.target && e.target.tagName === 'BUTTON')) { e.preventDefault(); if (UIS.mode === 'espada') swordCmd('secuencia'); else cast(UIS.el, UIS.forma); }
  else if (k === 'v') swordCmd('toggle'); else if (k === 'i') swordCmd('imbuir'); else if (k === 't') swordCmd('atacar'); else if (k === 'g') swordCmd('secuencia'); else if (k === 'm') setMode(UIS.mode === 'espada' ? 'hechizo' : 'espada');
});
try { if (localStorage.getItem('fenix_hechizos_panel') === '0') panel(false); } catch (e) {}
syncUI(); setCam(0); setQuality('alto'); resize(); setMode('hechizo');
if (ready && !SW.built) buildSword();
/* ---------- barra de vida y números de daño (DOM sobre el canvas) ---------- */
const _pv = new V(), dmgEls = []; for (let i = 0; i < 8; i++) { const d = document.createElement('div'); d.className = 'n'; $('dmg').appendChild(d); dmgEls.push(d); }
function overlay() {
  const on = UIS.mode === 'espada' && ready, hb = $('hpbar'); hb.style.display = on ? 'block' : 'none'; if (!on) { dmgEls.forEach(d => d.style.display = 'none'); return; }
  const W = innerWidth, Hh = innerHeight;
  _pv.set(0, 2.3, TGT.z).project(camera); hb.style.transform = `translate(${((_pv.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-_pv.y * 0.5 + 0.5) * Hh).toFixed(1)}px)`; hb.firstElementChild.style.width = Math.max(0, SW.hp / SW.hpMax * 100).toFixed(1) + '%'; hb.setAttribute('aria-valuenow', Math.max(0, SW.hp));
  for (let i = 0; i < dmgEls.length; i++) { const d = dmgEls[i], n = SWM.numbers[i]; if (!n) { d.style.display = 'none'; continue; }
    _pv.set(n.x, n.y + n.t * 0.9, n.z).project(camera); d.style.display = 'block'; if (d.textContent !== n.txt) d.textContent = n.txt; d.className = 'n' + (n.big ? ' big' : ''); d.style.color = n.col; d.style.opacity = Math.max(0, 1 - Math.max(0, n.t - 0.7) / 0.6).toFixed(2); d.style.transform = `translate(${((_pv.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-_pv.y * 0.5 + 0.5) * Hh).toFixed(1)}px)`; }
}
const waitReady = setInterval(() => { if (ready) { clearInterval(waitReady); $('estado').textContent = 'Listo'; } }, 100);
if (!TEST) requestAnimationFrame(loop);

/* ---------- API de pruebas ---------- */
const _swLn = new THREE.Line3(), _swLc = new V(), _swLb = new V();
function swordState() {
  if (!SW.built) return null;
  _swLb.copy(SW.gripC); bladePoint(0.05, _swLb, 0); _swLn.set(_swLb, SW.tip); _swLn.closestPointToPoint(PF.l.c, true, _swLc); const s = _swLc.sub(_swLb).length() / Math.max(1e-4, _swLb.distanceTo(SW.tip)); _swLn.closestPointToPoint(PF.l.c, true, _swLc);
  return { drawn: SW.drawn, attached: SW.attached, imbued: SW.imbued, imbueP: +SW.imbueP.toFixed(3), hp: SW.hp, cuts: SW.cuts, total: SWM.total, lastDmg: SWM.lastDmg, crescents: CRES.filter(c => c.on).length, gripDist: PF.r.c.distanceTo(SW.gripC), leftDist: PF.l.c.distanceTo(_swLc), leftS: +s.toFixed(3),
    tip: SW.tip.toArray(), gripC: SW.gripC.toArray(), phase: CAST.spell && CAST.spell.name || '', queue: SQ.q.length, crescentPos: (() => { const c = CRES.find(q => q.on); return c ? c.mesh.position.toArray() : null; })(), rightPalm: PF.r.c.toArray(), leftPalm: PF.l.c.toArray(), pull: +SW.pullS.toFixed(3), shell: !!(SWG.shell && SWG.shell.visible) };
}
const handsInfo = () => ({ lp: PF.l.c.toArray(), rp: PF.r.c.toArray(), ln: PF.l.n.toArray(), rn: PF.r.n.toArray() });
window.__HECHIZOS__ = {
  ready: () => ready && SW.built,
  espada: (c) => { swordCmd(c); return window.__HECHIZOS__.state(); },
  mode: (mo) => setMode(mo),
  el: (e) => { UIS.el = e; syncUI(); },
  cast: (el, f) => { cast(el, f || 0); return window.__HECHIZOS__.state(); },
  step(n = 1, noRender) { for (let i = 0; i < n; i++) tick(); if (!noRender) frame(1); return window.__HECHIZOS__.state(); },
  state() {
    if (!ready) return { ready };
    const ch = wp(B.spine_03, new V()), pe = wp(B.pelvis, new V()), nk = wp(B.neck_01, new V());
    return { ready, el: UIS.el, forma: UIS.forma, t: +CAST.t.toFixed(3), casting: !!CAST.spell, busy: FX.busy(), fx: FX.stats(), hands: handsInfo(), chest: ch.toArray(), pelvis: pe.toArray(),
      lean: Math.atan2(nk.clone().sub(pe).dot(new V(0, 0, 1)), nk.y - pe.y), yaw: cur[CH.yaw], ctl: Array.from(cur), light: FX.lightInfo(), frames: S.frames, sword: swordState(), mode: UIS.mode };
  },
  camera: (i) => { setCam(i); renderFrame(); },
  cameraAt: (x, y, z, tx, ty, tz) => { camera.position.set(x, y, z); controls.target.set(tx, ty, tz); controls.update(); },
  render: () => renderFrame(),
  quality: q => { $('sCal').value = q; setQuality(q); FX.quality(); },
  info: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length }),
  idle: () => { CAST.spell = null; cur.set(REST); },
  _dbg: () => ({ THREE, scene, camera, renderer, char, H, B, wp, FX, controls, UIS }),
};
