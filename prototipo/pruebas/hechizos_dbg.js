// depuración: node hechizos_dbg.js elemento forma "t1,t2,t3,t4" salida [cámara: índice o "x,y,z,tx,ty,tz"] [ancho]
// Saca una hoja de contacto (2 columnas) con la escena a esos instantes.
const { chromium } = require('playwright'); const path = require('path'), cp = require('child_process'), fs = require('fs');
const base = path.resolve(__dirname, '..'), pkg = path.join(base, '.three/package');
(async () => {
  const [el, forma, tts, out, cam, wd] = process.argv.slice(2), W = +(wd || 960), Hh = Math.round(W * 9 / 16);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: W, height: Hh } })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log(m.type(), m.text().slice(0, 300)); });
  await p.route('**/npm/three@0.147.0/**', rt => rt.fulfill({ path: pkg + '/' + rt.request().url().split('three@0.147.0/')[1], contentType: 'application/javascript' }));
  await p.goto('file://' + path.join(base, 'hechizos', 'hechizos.html') + '?test=1');
  await p.waitForFunction(() => window.__HECHIZOS__ && window.__HECHIZOS__.ready(), null, { timeout: 40000 });
  await p.keyboard.press('h');
  if (cam !== undefined && cam !== '') { if (cam.includes(',')) await p.evaluate(a => window.__HECHIZOS__.cameraAt(...a.split(',').map(Number)), cam); else await p.evaluate(c => window.__HECHIZOS__.camera(+c), cam); }
  await p.evaluate(([e, f]) => window.__HECHIZOS__.cast(e, +f), [el, forma]);
  const ts = tts.split(',').map(Number), files = []; let now = 0;
  for (const t of ts) {
    const s = await p.evaluate(n => window.__HECHIZOS__.step(n), Math.round((t - now) * 60)); now = t;
    console.log(t, JSON.stringify(s.fx), 'hands', s.hands.lp.map(v => +v.toFixed(2)), s.hands.rp.map(v => +v.toFixed(2)), 'lean', +s.lean.toFixed(2));
    const f = out + '_' + t + '.png'; await p.screenshot({ path: f }); files.push(f);
  }
  await b.close();
  cp.execFileSync('python3', ['-I', '-c', `import sys;from PIL import Image
fs=sys.argv[2:];ims=[Image.open(f).convert("RGB") for f in fs];w,h=ims[0].size
if len(ims)==1: ims[0].save(sys.argv[1],"WEBP",quality=88)
else:
    cols=2;rows=(len(ims)+1)//2;s=Image.new("RGB",(w*cols,h*rows))
    for i,im in enumerate(ims): s.paste(im,((i%cols)*w,(i//cols)*h))
    s.save(sys.argv[1],"WEBP",quality=85)`, out + '.webp', ...files]);
  files.forEach(f => fs.unlinkSync(f));
})();
