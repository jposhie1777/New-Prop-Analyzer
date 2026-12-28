import json, struct, sys, io
from PIL import Image
src = sys.argv[1]
b = open(src, 'rb').read(); l = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + l]); off = 20 + l
bl = struct.unpack('<I', b[off:off + 4])[0]; bins = b[off + 8: off + 8 + bl]
views = g['bufferViews']; data = [bins[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']] for v in views]
for im in g.get('images', []):
    i = im['bufferView']; pil = Image.open(io.BytesIO(data[i])); out = io.BytesIO()
    if im.get('mimeType') == 'image/png': pil.save(out, 'PNG')
    else: pil.convert('RGB').save(out, 'JPEG', quality=88)
    data[i] = out.getvalue()
nb = bytearray()
for v, d in zip(views, data):
    while len(nb) % 4: nb.append(0)
    v['byteOffset'] = len(nb); v['byteLength'] = len(d); nb += d
while len(nb) % 4: nb.append(0)
g['buffers'][0]['byteLength'] = len(nb)
js = json.dumps(g, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(nb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(nb), 0x004E4942) + bytes(nb)
open(src, 'wb').write(out); print('fixed', src, len(out))
