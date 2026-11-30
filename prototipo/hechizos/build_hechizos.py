"""Genera hechizos.html autocontenido a partir de hechizos.src.html.

Incrusta heroe.glb y las texturas (base64) y los scripts de js/ (orden de <!--__JS__-->: scene, rig, choreo, fx, main).
Uso: python3 prototipo/hechizos/build_hechizos.py [personaje.glb] [salida.html]
"""
import base64, os, sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(os.path.dirname(here))
proto = os.path.dirname(here)
glb = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'juego', 'public', 'assets', 'personajes', 'heroe.glb')
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, 'hechizos.html')
TEXDIR = os.path.join(proto, 'exterior', 'assets')
JS = ['scene.js', 'rig.js', 'choreo.js', 'sword.js', 'fx_core.js', 'fx_elementos.js', 'fx_extra.js', 'sword_fx.js', 'main.js']

b64 = lambda p: 'data:image/webp;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
s = open(os.path.join(here, 'hechizos.src.html'), encoding='utf-8').read()
assert s.count("/*__GLB__*/''") == 1
s = s.replace("/*__GLB__*/''", "'" + base64.b64encode(open(glb, 'rb').read()).decode() + "'")
for n in ['barro_Diffuse', 'barro_nor_gl', 'roca_talud_Diffuse', 'madera_Diffuse']:
    tag = "/*__TEX_%s__*/''" % n
    assert s.count(tag) == 1, tag
    s = s.replace(tag, "'" + b64(os.path.join(TEXDIR, n + '.webp')) + "'")
code = ''
for f in JS:
    code += '<script>\n\'use strict\';\n' + open(os.path.join(here, 'js', f), encoding='utf-8').read() + '\n</script>\n'
assert s.count('<!--__JS__-->') == 1
s = s.replace('<!--__JS__-->', code)
open(out, 'w', encoding='utf-8').write(s)
mb = os.path.getsize(out) / 1048576
print(f'hechizos: {out} ({mb:.2f} MB)')
assert mb <= 16, 'hechizos.html supera 16 MB'
