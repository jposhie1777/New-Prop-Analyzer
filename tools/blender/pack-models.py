# Pack an embedded .gltf into a compact .glb: keep chosen animations (with every other keyframe),
# shrink textures to JPEG, drop everything unused.
import json, base64, struct, sys, io, array
from PIL import Image

def pack(src, dst, keep, tex=512, decimate=2):
    j = json.load(open(src))
    data = base64.b64decode(j['buffers'][0]['uri'].split(',', 1)[1])
    out = bytearray(); bvs = []; bvmap = {}; accs = []; accmap = {}

    def add(b, target=None, stride=None):
        while len(out) % 4: out.append(0)
        bv = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(b)}
        if target: bv['target'] = target
        if stride: bv['byteStride'] = stride
        out.extend(b); bvs.append(bv); return len(bvs) - 1

    def raw_bv(i):
        o = j['bufferViews'][i]; s = o.get('byteOffset', 0); return data[s:s + o['byteLength']]

    def copy_acc(i):
        if i in accmap: return accmap[i]
        a = dict(j['accessors'][i]); bi = a['bufferView']
        if bi not in bvmap:
            o = j['bufferViews'][bi]; bvmap[bi] = add(raw_bv(bi), o.get('target'), o.get('byteStride'))
        a['bufferView'] = bvmap[bi]; accs.append(a); accmap[i] = len(accs) - 1; return accmap[i]

    def floats(i):
        a = j['accessors'][i]; o = j['bufferViews'][a['bufferView']]
        ncomp = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        assert a['componentType'] == 5126 and not o.get('byteStride'), 'unexpected layout'
        s = o.get('byteOffset', 0) + a.get('byteOffset', 0)
        arr = array.array('f'); arr.frombytes(data[s:s + a['count'] * ncomp * 4]); return arr, ncomp, a['type']

    def new_float_acc(vals, ncomp, typ, minmax=False):
        b = array.array('f', vals).tobytes(); bi = add(b)
        a = {'bufferView': bi, 'componentType': 5126, 'count': len(vals) // ncomp, 'type': typ}
        if minmax: a['min'] = [min(vals)]; a['max'] = [max(vals)]
        accs.append(a); return len(accs) - 1

    for m in j['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: copy_acc(v) for k, v in p['attributes'].items()}
            if 'indices' in p: p['indices'] = copy_acc(p['indices'])
            if 'targets' in p: p['targets'] = [{k: copy_acc(v) for k, v in t.items()} for t in p['targets']]
    for s in j.get('skins', []):
        if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = copy_acc(s['inverseBindMatrices'])

    anims = []
    for an in j.get('animations', []):
        if an['name'] not in keep: continue
        samplers = []
        for s in an['samplers']:
            t, _, _ = floats(s['input']); v, nc, typ = floats(s['output'])
            n = len(t)
            idx = list(range(0, n, decimate)) if s.get('interpolation', 'LINEAR') != 'CUBICSPLINE' and n > 3 else list(range(n))
            if idx[-1] != n - 1: idx.append(n - 1)
            if n > 2 and all(abs(v[i * nc + c] - v[c]) < 1e-5 for i in range(n) for c in range(nc)): idx = [0, n - 1]
            if s.get('interpolation') == 'CUBICSPLINE':
                s2 = dict(s); s2['input'] = copy_acc(s['input']); s2['output'] = copy_acc(s['output']); samplers.append(s2); continue
            tv = [t[i] for i in idx]; ov = [v[i * nc + c] for i in idx for c in range(nc)]
            samplers.append({'input': new_float_acc(tv, 1, 'SCALAR', True), 'output': new_float_acc(ov, nc, typ), 'interpolation': s.get('interpolation', 'LINEAR')})
        an['samplers'] = samplers; anims.append(an)
    j['animations'] = anims
    if not anims: j.pop('animations')

    for im in j.get('images', []):
        if 'bufferView' not in im: continue
        img = Image.open(io.BytesIO(raw_bv(im['bufferView']))).convert('RGB')
        if max(img.size) > tex: img = img.resize((tex, tex), Image.LANCZOS)
        bio = io.BytesIO(); img.save(bio, 'JPEG', quality=86); im['bufferView'] = add(bio.getvalue()); im['mimeType'] = 'image/jpeg'

    j['accessors'] = accs; j['bufferViews'] = bvs
    while len(out) % 4: out.append(0)
    j['buffers'] = [{'byteLength': len(out)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + out
    open(dst, 'wb').write(glb)
    return len(glb)

if __name__ == '__main__':
    import os
    M = os.path.dirname(os.path.abspath(__file__)) + '/models/'; O = sys.argv[1]
    os.makedirs(O, exist_ok=True)
    SETS = {
        'Warrior': ['Idle', 'Idle_Weapon', 'Walk', 'Run', 'Run_Weapon', 'Sword_Attack', 'Sword_Attack2', 'RecieveHit', 'Death', 'Roll'],
        'Wizard': ['Idle', 'Walk', 'Spell1'], 'Cleric': ['Idle', 'Walk', 'Spell1'], 'Ranger': ['Idle', 'Walk'],
        'Rogue': ['Idle', 'Walk'], 'Monk': ['Idle', 'Walk'],
        'Wolf': ['Idle', 'Walk', 'Gallop', 'Attack', 'Idle_HitReact1', 'Death', 'Eating'],
        'Deer': ['Idle', 'Eating', 'Walk', 'Gallop'], 'Stag': ['Idle', 'Eating', 'Walk', 'Gallop'],
        'Horse': ['Idle', 'Eating', 'Idle_2'],
    }
    tot = 0
    for k, keep in SETS.items():
        n = pack(M + k + '.gltf', O + '/' + k.lower() + '.glb', set(keep)); tot += n
        print(f'{k:8} {n // 1024:5} KB')
    print('total', tot // 1024, 'KB')
