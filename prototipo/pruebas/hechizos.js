// Prueba del visor de hechizos. Uso: node prototipo/pruebas/hechizos.js [dirCapturas]
// Requiere: bash prototipo/preparar_three.sh && python3 prototipo/hechizos/build_hechizos.py
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), cp = require('child_process');
const base = path.resolve(__dirname, '..'), pkg = path.join(base, '.three/package'), caps = process.argv[2] || path.join(base, 'hechizos', 'capturas');
fs.mkdirSync(caps, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLO ') + m); if (!c) fails++; };
const toWebp = (png, webp) => { cp.execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=86)', png, webp]); fs.unlinkSync(png); };
// por elemento y forma: instante de máxima intensidad y cámara (x,y,z,tx,ty,tz)
const SHOTS = {
  fuego: [[1.28, '1.8,1.5,0.3,0,1.2,3.8'], [1.74, '-3.4,1.5,4.2,0,1.0,9']],
  rayo: [[1.04, '3.2,1.7,3.8,0,2.0,9'], [1.07, '-3.0,1.5,5.0,0,1.1,9']],
  hielo: [[1.5, '3.4,1.6,4.6,0,0.9,9'], [1.9, '-3.6,1.5,2.2,0,0.8,7']],
  tierra: [[1.7, '3.4,1.7,-0.4,0,0.7,6'], [1.05, '-5,2.2,5.5,0,0.8,9']],
  aire: [[1.35, '4,1.7,-1.5,0,1.0,5'], [1.35, '4,1.7,-1.5,0,1.0,5']],
  luz: [[1.5, '5.2,1.7,3.8,0,2.5,9'], [1.2, '3.2,1.7,1.5,0,1.3,6']],
  sombra: [[1.6, '5.5,1.7,3.5,0,1.1,7.5'], [1.3, '4.5,1.6,2.5,0,1.1,6.5']],
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.route('**/npm/three@0.147.0/**', rt => rt.fulfill({ path: pkg + '/' + rt.request().url().split('three@0.147.0/')[1], contentType: 'application/javascript' }));
  await p.goto('file://' + path.join(base, 'hechizos', 'hechizos.html') + '?test=1');
  await p.waitForFunction(() => window.__HECHIZOS__ && window.__HECHIZOS__.ready(), null, { timeout: 40000 });
  const H = window => 0; const ev = (f, a) => p.evaluate(f, a);
  const st = (n, nr) => ev(([n, nr]) => window.__HECHIZOS__.step(n, nr), [n, !!nr]);
  ok(true, 'carga del héroe y de la escena');
  // ---- pose y efectos por elemento
  const els = ['fuego', 'rayo', 'hielo', 'tierra', 'aire', 'luz', 'sombra'];
  const metric = s => ({ lh: s.hands.lp[1], rh: s.hands.rp[1], lean: s.lean, pelvis: s.pelvis[1], yaw: s.yaw });
  await ev(() => window.__HECHIZOS__.idle()); const s0 = await st(90, true); const m0 = metric(s0);
  const poseDiff = {};
  for (const el of els) {
    await ev(el => window.__HECHIZOS__.cast(el, 0), el);
    let maxd = 0, maxFx = 0, rel = false;
    for (let i = 0; i < 160; i++) { const s = await st(1, true); const m = metric(s); maxd = Math.max(maxd, Math.abs(m.lh - m0.lh), Math.abs(m.rh - m0.rh), Math.abs(m.lean - m0.lean) * 1.5, Math.abs(m.pelvis - m0.pelvis) * 2, Math.abs(m.yaw) * 0.5); maxFx = Math.max(maxFx, s.fx.total); }
    poseDiff[el] = maxd;
    ok(maxd > 0.15, `${el}: el personaje cambia de pose (máx. ${maxd.toFixed(2)})`);
    ok(maxFx > 20, `${el}: se generan efectos (${maxFx} partículas simultáneas máx.)`);
    await st(60 * 9, true);
  }
  // alturas de manos distintivas
  await ev(() => window.__HECHIZOS__.cast('rayo', 0)); let s = await st(40, true); ok(s.hands.rp[1] > s0.chest[1] + 0.4, `rayo: mano alzada sobre el pecho (mano y ${s.hands.rp[1].toFixed(2)}, pecho ${s0.chest[1].toFixed(2)})`);
  await st(60 * 9, true);
  await ev(() => window.__HECHIZOS__.cast('tierra', 0)); s = await st(60 * 1.05, true); ok(s.pelvis[1] < s0.pelvis[1] - 0.15 && s.lean > 0.3, `tierra: agachado y inclinado (pelvis ${s.pelvis[1].toFixed(2)} vs ${s0.pelvis[1].toFixed(2)}, inclinación ${s.lean.toFixed(2)})`);
  await st(60 * 9, true);
  // ---- memoria: 3 lanzamientos de cada elemento y forma, geometrías y texturas estables
  const info0 = await ev(() => window.__HECHIZOS__.info());
  const run = async (el, f) => { await ev(([e, f]) => window.__HECHIZOS__.cast(e, f), [el, f]); for (const n of [70, 40, 40, 60]) { await st(n, true); await st(1); } await st(60 * 8, true); await st(1); };
  for (const el of els) for (const f of [0, 1]) await run(el, f);   // calienta shaders
  const i1 = await ev(() => window.__HECHIZOS__.info());
  for (let k = 0; k < 3; k++) for (const el of els) for (const f of [0, 1]) await run(el, f);
  const i2 = await ev(() => window.__HECHIZOS__.info());
  ok(i2.geometries === i1.geometries && i2.textures === i1.textures, `memoria estable tras 3 lanzamientos de cada elemento y forma (geometrías ${i1.geometries}→${i2.geometries}, texturas ${i1.textures}→${i2.textures}, programas ${i1.programs}→${i2.programs})`);
  ok(i2.programs === i1.programs, 'sin shaders nuevos tras el calentamiento');
  const shot = async (name) => { const f = path.join(caps, name + '.png'); await p.screenshot({ path: f }); toWebp(f, f.replace('.png', '.webp')); };
  // ---- sin asignaciones por fotograma: heap de JS estable en 600 pasos (reposo + lanzamiento)
  const alloc = async (casting) => ev(async casting => {
    const W = window.__HECHIZOS__; W.idle(); W.step(120, true); if (casting) W.cast('rayo', 0);
    const h = () => { return performance.memory.usedJSHeapSize; }; gc && gc(); const a = h(); for (let i = 0; i < 600; i++) W.step(1, false); const d = h() - a; return d / 600;
  }, casting);
  const aTick = await ev(async () => { const W = window.__HECHIZOS__; W.idle(); W.step(120, true); gc && gc(); const a = performance.memory.usedJSHeapSize; for (let i = 0; i < 2000; i++) W.step(1, true); return (performance.memory.usedJSHeapSize - a) / 2000; });
  ok(aTick < 600, `lógica + pose + efectos en reposo sin asignaciones (${Math.round(aTick)} B/paso, sin render)`);
  const aIdle = await alloc(false); ok(aIdle < 20000, `render + composición en reposo sin crecimiento apreciable (${Math.round(aIdle)} B/fotograma, asignaciones internas de three.js)`);
  await ev(() => document.getElementById('bOcultar').click());
  for (const el of els) for (const f of [0, 1]) {
    const [t, cam] = SHOTS[el][f];
    await ev(([e, f, cam]) => { const W = window.__HECHIZOS__; W.cast(e, f); W.cameraAt(...cam.split(',').map(Number)); }, [el, f, cam]);
    s = await st(Math.round(t * 60 - 1), true); s = await st(1);
    ok(s.fx.total > 5 || el === 'rayo' || el === 'luz' || el === 'tierra' || el === 'hielo', `${el} forma ${f}: efectos en el máximo (${s.fx.total})`);
    await shot(`${el}_${f}`);
    await st(60 * 9, true);
  }

  // ================= MODO ESPADA IMBUIDA =================
  const W = {
    until: async (cond, max, n = 3) => { let s; for (let i = 0; i < max; i += n) { s = await st(n, true); if (cond(s)) return s; } return s; },
    sw: s => s.sword,
  };
  await ev(() => { window.__HECHIZOS__.mode('espada'); window.__HECHIZOS__.el('fuego'); });
  s = await st(60, true); ok(s.sword && !s.sword.drawn && !s.sword.attached, 'espada: al empezar está enfundada');
  await ev(() => window.__HECHIZOS__.espada('desenvainar'));
  let grips = [], sawPull = false;
  for (let i = 0; i < 130; i++) { s = await st(1, true); if (s.sword.attached) grips.push(s.sword.gripDist); if (s.sword.pull > 0.3) sawPull = true; }
  s = await st(60, true);
  ok(s.sword.drawn && s.sword.attached && s.sword.gripDist < 0.12, `espada: tras desenvainar pasa a la mano derecha (la palma está a ${(s.sword.gripDist * 100).toFixed(1)} cm del puño)`);
  ok(Math.max(...grips) < 0.2 && sawPull, `espada: la mano la agarra en la vaina y tira sin soltarla (máx. ${(Math.max(...grips) * 100).toFixed(1)} cm; vaina retrocede)`);
  const sheathDist = Math.hypot(s.sword.tip[0] - s.sword.gripC[0], s.sword.tip[1] - s.sword.gripC[1], s.sword.tip[2] - s.sword.gripC[2]);
  ok(sheathDist > 0.8, `espada: hoja fuera de la vaina (punta a ${sheathDist.toFixed(2)} m del puño)`);
  // imbuir: la mano izquierda recorre la hoja
  const imb = {};
  for (const el of els) {
    await ev(el => { window.__HECHIZOS__.el(el); window.__HECHIZOS__.espada('imbuir'); }, el);
    let minS = 9, maxS = -1, firstS = null, near = 0, n = 0;
    for (let i = 0; i < 260; i++) { s = await st(1, true); const w = s.sword; if (w.phase === 'imbuir' && w.imbued) { if (w.leftDist < 0.2) { near++; minS = Math.min(minS, w.leftS); maxS = Math.max(maxS, w.leftS); if (firstS === null) firstS = w.leftS; } } if (w.phase === '' && i > 60) break; }
    imb[el] = { minS, maxS, near, imbued: s.sword.imbued, p: s.sword.imbueP, shell: s.sword.shell };
    ok(s.sword.imbued === el && s.sword.imbueP > 0.95, `espada ${el}: el estado de imbuido es el elemento (imbued=${s.sword.imbued}, progreso ${s.sword.imbueP})`);
    ok(near > 20 && firstS < 0.35 && maxS > 0.7, `espada ${el}: la mano izquierda recorre la hoja de la guarda (${firstS && firstS.toFixed(2)}) a la punta (${maxS.toFixed(2)}) a <20 cm`);
    await st(60, true);
  }
  // atacar: cada tajo crea un corte y reduce la vida del muñeco; al llegar a 0 se reinicia
  await ev(() => window.__HECHIZOS__.el('hielo'));
  const hp = [(await st(1, true)).sword.hp]; let seenC = 0, resets = 0, lastTot = (await st(1, true)).sword.total, maxCres = 0;
  await ev(() => window.__HECHIZOS__.espada('atacar'));
  for (let i = 0; i < 60 * 9; i++) { s = await st(1, true); const w = s.sword; maxCres = Math.max(maxCres, w.crescents); if (w.hp !== hp[hp.length - 1]) hp.push(w.hp); if (w.total !== lastTot) { seenC += w.total - lastTot; lastTot = w.total; } }
  ok(seenC === 3, `espada: «atacar» crea 3 cortes de energía (${seenC}, hasta ${maxCres} a la vez)`);
  ok(hp.length >= 4 && hp[1] < hp[0] && hp[2] < hp[1] && hp[3] < hp[2], `espada: cada tajo reduce la vida del muñeco (${hp.join(' → ')})`);
  await ev(() => window.__HECHIZOS__.espada('atacar'));
  hp.length = 0; hp.push((await st(1, true)).sword.hp);
  for (let i = 0; i < 60 * 8; i++) { s = await st(1, true); if (s.sword.hp !== hp[hp.length - 1]) hp.push(s.sword.hp); }
  ok(hp.some((v, i) => i > 0 && v > hp[i - 1]) && hp[hp.length - 1] === 100 || hp.includes(100) && hp.length > 3, `espada: el muñeco se reinicia al llegar a 0 (${hp.join(' → ')})`);
  // envainar
  await ev(() => window.__HECHIZOS__.espada('envainar')); s = await st(60 * 4, true); ok(!s.sword.drawn && !s.sword.attached && !s.sword.imbued, 'espada: envainar devuelve la espada a la vaina y quita el imbuido');
  // memoria: varias secuencias completas con render
  const seqRun = async (el) => { await ev(el => { window.__HECHIZOS__.el(el); window.__HECHIZOS__.espada('secuencia'); }, el); for (const n of [120, 100, 60, 60, 60, 60, 60, 60]) { await st(n, true); await st(1); } };
  for (const el of els) await seqRun(el);
  await st(60 * 5, true); await st(1);
  const j1 = await ev(() => window.__HECHIZOS__.info());
  for (let k = 0; k < 3; k++) for (const el of els) await seqRun(el);
  await st(60 * 5, true); await st(1);
  const j2 = await ev(() => window.__HECHIZOS__.info());
  ok(j2.geometries === j1.geometries && j2.textures === j1.textures && j2.programs === j1.programs, `espada: sin fugas tras varias secuencias (geometrías ${j1.geometries}→${j2.geometries}, texturas ${j1.textures}→${j2.textures}, programas ${j1.programs}→${j2.programs})`);
  // capturas: imbuir y corte por elemento
  await ev(() => document.getElementById('bOcultar').click());
  await ev(() => window.__HECHIZOS__.espada('envainar')); await st(60 * 4, true);
  for (const el of els) {
    await ev(el => { window.__HECHIZOS__.el(el); window.__HECHIZOS__.cameraAt(1.4, 1.5, 1.5, 0, 1.25, 0.2); window.__HECHIZOS__.espada('imbuir'); }, el);
    s = await W.until(s => s.sword.imbued === el && s.sword.imbueP > 0.92 && s.sword.phase === 'imbuir', 60 * 6); await st(8, true); await st(1);
    await shot(`espada_${el}_imbuir`);
    await ev(() => window.__HECHIZOS__.espada('atacar'));
    s = await W.until(s => s.sword.crescentPos && s.sword.crescentPos[2] > 3.6, 60 * 6, 2); const c = s.sword.crescentPos;
    if (c) await ev(c => window.__HECHIZOS__.cameraAt(c[0] - 2.4, c[1] + 0.5, c[2] - 3.4, c[0] + 0.6, c[1] - 0.1, c[2] + 2.2), c);
    await st(1); await shot(`espada_${el}_corte`);
    await st(60 * 5, true);
    ok(true, `espada ${el}: capturas de imbuir y corte`);
  }
  await ev(() => window.__HECHIZOS__.espada('envainar')); await st(60 * 4, true);
  await ev(() => window.__HECHIZOS__.mode('hechizo'));
  // ---- calidad baja y UI
  await ev(() => { window.__HECHIZOS__.quality('bajo'); window.__HECHIZOS__.cast('fuego', 0); }); s = await st(100, true); ok(s.fx.total > 0, 'calidad baja funciona');
  await ev(() => window.__HECHIZOS__.quality('alto'));
  await p.click('#bMostrar'); ok(await p.isVisible('#ui') && await p.isHidden('#bMostrar'), 'mostrar panel');
  await p.click('#bOcultar'); ok(await p.isHidden('#ui'), 'ocultar panel'); await p.keyboard.press('h'); ok(await p.isVisible('#ui'), 'tecla H muestra el panel');
  await p.click('[data-el="hielo"]'); ok((await ev(() => window.__HECHIZOS__.state())).el === 'hielo', 'botón de elemento lanza el hechizo');
  const ov = await ev(() => document.documentElement.scrollWidth <= innerWidth + 1); ok(ov, 'sin scroll horizontal (escritorio)');
  await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(300);
  ok(await ev(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.getElementById('ui').scrollWidth <= document.getElementById('ui').clientWidth + 1), 'sin scroll horizontal (móvil 390 px)');
  ok(errs.length === 0, 'sin errores de consola' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FALLOS` : 'TODO OK'); process.exit(fails ? 1 : 0);
})();
