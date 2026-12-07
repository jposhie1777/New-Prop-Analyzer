# Mixamo character (FBX 7.x, with skin) -> game glb with the hero move set.
# usage: python -I mxchar.py CHAR.fbx OUT.glb  (WALK fbx and the hero library glb below)
import bpy, sys, json, struct
from mathutils import Quaternion, Vector, Matrix
CHARF, OUT = sys.argv[-2], sys.argv[-1]
WALK = '/root/.claude/uploads/e7f45070-3673-5695-abe5-635ababa68f1/68adabb9-Walking.fbx'
LIB = '/home/user/New-Prop-Analyzer/docs/aldenmere3d/models/hero/hero_anims.glb'
LIBCLIPS = {'Jog_Fwd_Loop': 1, 'Sprint_Loop': 1, 'Spell_Simple_Shoot': 1, 'Hit_Chest': 1, 'Death01': 0, 'PickUp_Table': 1, 'Sword_Idle': 1, 'Sword_Regular_A': 1, 'Sword_Regular_B': 1, 'Sword_Regular_C': 1}  # 1 = in place
UE = {'Hips': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head'}
for s, t in (('Left', 'l'), ('Right', 'r')):
    UE.update({s+'Shoulder': 'clavicle_'+t, s+'Arm': 'upperarm_'+t, s+'ForeArm': 'lowerarm_'+t, s+'Hand': 'hand_'+t, s+'UpLeg': 'thigh_'+t, s+'Leg': 'calf_'+t, s+'Foot': 'foot_'+t, s+'ToeBase': 'ball_'+t})
    for f, g in (('Thumb', 'thumb'), ('Index', 'index'), ('Middle', 'middle'), ('Ring', 'ring'), ('Pinky', 'pinky')):
        for i in (1, 2, 3): UE[f'{s}Hand{f}{i}'] = f'{g}_0{i}_{t}'
CHILD = {'Hips': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head', 'Head': 'HeadTop_End'}
for s in ('Left', 'Right'):
    CHILD.update({s+'Shoulder': s+'Arm', s+'Arm': s+'ForeArm', s+'ForeArm': s+'Hand', s+'Hand': s+'HandMiddle1', s+'UpLeg': s+'Leg', s+'Leg': s+'Foot', s+'Foot': s+'ToeBase', s+'ToeBase': s+'Toe_End'})
    for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
        for i in (1, 2, 3): CHILD[f'{s}Hand{f}{i}'] = f'{s}Hand{f}{i+1}'
scene = bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; scene.render.fps = 30
bpy.ops.import_scene.fbx(filepath=CHARF)
tgt = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; mesh = [o for o in bpy.data.objects if o.type == 'MESH']
own = tgt.animation_data.action if tgt.animation_data else None
if own: own.name = 'Mx_Idle'; own.use_fake_user = True; tgt.animation_data.action = None
for pb in tgt.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
short = lambda n: n.split(':')[-1]
tb = sorted(tgt.data.bones, key=lambda b: len(b.parent_recursive))
TW = tgt.matrix_world.to_quaternion()
trest = {b.name: tgt.matrix_world @ b.matrix_local for b in tb}
tpos = {short(n): m.translation for n, m in trest.items()}
def tdir(k):
    c = CHILD.get(k); return (tpos[c] - tpos[k]) if c in tpos else None

def bake(name, src_rest, src_cur, frames, inplace, keep_root=False):
    """src_rest/src_cur: dict mixamo-short-name -> world Matrix (cur is a function of frame)."""
    A = {}
    for k in src_rest:
        if k not in tpos: continue
        d1 = tdir(k); c = CHILD.get(k); d2 = (src_rest[c].translation - src_rest[k].translation) if c in src_rest else None
        A[k] = d1.rotation_difference(d2) if d1 is not None and d2 is not None and d1.length > 1e-6 and d2.length > 1e-6 else Quaternion()
        if d1 is None or d2 is None:  # end bones: follow the parent's alignment
            p = tgt.data.bones['mixamorig:' + k].parent
            A[k] = A.get(short(p.name), Quaternion()) if p else Quaternion()
    hr = tpos['Hips'].z / max(1e-6, src_rest['Hips'].translation.z)
    act = bpy.data.actions.new(name); act.use_fake_user = True; tgt.animation_data_create(); tgt.animation_data.action = act
    for fi, f in enumerate(frames):
        cur = src_cur(f); world = {}
        for b in tb:
            k = short(b.name); pw = world[b.parent.name] if b.parent else TW
            prest = trest[b.parent.name].to_quaternion() if b.parent else TW
            restrel = prest.inverted() @ trest[b.name].to_quaternion()
            if k in cur and k in A:
                w = (cur[k].to_quaternion() @ src_rest[k].to_quaternion().inverted()) @ A[k] @ trest[b.name].to_quaternion()
                local = pw.inverted() @ w
            else: local = restrel; w = pw @ restrel
            world[b.name] = w
            pb = tgt.pose.bones[b.name]; pb.rotation_quaternion = restrel.inverted() @ local
            pb.keyframe_insert('rotation_quaternion', frame=fi + 1)
        d = (cur['Hips'].translation - src_rest['Hips'].translation) * hr
        if inplace: d.x = 0; d.y = 0
        pb = tgt.pose.bones['mixamorig:Hips']; pb.location = trest['mixamorig:Hips'].to_quaternion().inverted() @ d
        pb.keyframe_insert('location', frame=fi + 1)
    tgt.animation_data.action = None
    print('baked', name, len(frames))

# 1) moves recorded on Mixamo (other Mixamo rigs), kept in place
MXCLIPS = [(WALK, 'Mx_Walk'), ('/root/.claude/uploads/e7f45070-3673-5695-abe5-635ababa68f1/903a998b-Running.fbx', 'Mx_Run'), ('/root/.claude/uploads/e7f45070-3673-5695-abe5-635ababa68f1/203a6a49-Standard_Run.fbx', 'Mx_Run2'), ('/root/.claude/uploads/e7f45070-3673-5695-abe5-635ababa68f1/4505decb-Standing_Draw_Arrow.fbx', 'Mx_Draw')]
for path, cname in MXCLIPS:
    before = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=path); new = [o for o in bpy.data.objects if o not in before]
    src = [o for o in new if o.type == 'ARMATURE'][0]; sa = src.animation_data.action; f0, f1 = map(int, sa.frame_range)
    srest = {short(b.name): src.matrix_world @ b.matrix_local for b in src.data.bones}
    def cur_mx(f, src=src):
        scene.frame_set(f); return {short(pb.name): src.matrix_world @ pb.matrix for pb in src.pose.bones}
    bake(cname, srest, cur_mx, range(f0, f1 + 1), True)
    for o in new: bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        if not a.use_fake_user: bpy.data.actions.remove(a)

# 2) the hero library (UE-style skeleton as empties): rest straight from the file's nodes
# rest pose straight from the file's nodes (the importer turns each node from Y-up to Z-up: conv @ M @ conv^-1)
b = open(LIB, 'rb').read(); l = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + l])
conv = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
par = {}
for i, n in enumerate(g['nodes']):
    for c in n.get('children', []): par[c] = i
def lm(n):
    t = Matrix.Translation(n.get('translation', [0, 0, 0])); r = n.get('rotation', [0, 0, 0, 1]); q = Quaternion((r[3], r[0], r[1], r[2])).to_matrix().to_4x4()
    s = n.get('scale', [1, 1, 1]); return t @ q @ Matrix.Diagonal((*s, 1))
def wm(i): return (wm(par[i]) @ lm(g['nodes'][i])) if i in par else lm(g['nodes'][i])
ue_rest = {g['nodes'][i]['name']: conv @ wm(i) @ conv.inverted() for i in range(len(g['nodes']))}
inv = {v: k for k, v in UE.items()}
srest = {k: ue_rest[v] for k, v in UE.items() if v in ue_rest}
for s in ('Left', 'Right'):  # end points for directions
    t = s[0].lower(); srest[s + 'Toe_End'] = ue_rest['ball_leaf_' + t]; srest[s + 'HandMiddle4'] = ue_rest['middle_04_leaf_' + t]
    for f, gg in (('Thumb', 'thumb'), ('Index', 'index'), ('Ring', 'ring'), ('Pinky', 'pinky')): srest[f'{s}Hand{f}4'] = ue_rest[f'{gg}_04_leaf_{t}']
srest['HeadTop_End'] = Matrix.Translation(ue_rest['Head'].translation + Vector((0, 0, 0.2))) @ ue_rest['Head'].to_quaternion().to_matrix().to_4x4()
before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=LIB); new = [o for o in bpy.data.objects if o not in before]
emp = {o.name: o for o in new}
for o in new:
    if o.animation_data:
        for t in list(o.animation_data.nla_tracks): o.animation_data.nla_tracks.remove(t)
for clip, inplace in LIBCLIPS.items():
    act = bpy.data.actions.get(clip)
    if not act: print('missing', clip); continue
    for o in new:
        o.animation_data_create(); o.animation_data.action = act
        sl = act.slots.get('OB' + o.name); o.animation_data.action_slot = sl
    f0, f1 = map(int, act.frame_range)
    def cur_ue(f):
        scene.frame_set(f); return {inv[n]: emp[n].matrix_world.copy() for n in inv if n in emp}
    bake(clip, srest, cur_ue, range(f0, f1 + 1), bool(inplace))
for o in new: bpy.data.objects.remove(o)
for a in list(bpy.data.actions):
    if not a.use_fake_user: bpy.data.actions.remove(a)
for a in list(bpy.data.actions):
    if '|' in a.name: bpy.data.actions.remove(a)
for a in bpy.data.actions:
    if a.name.endswith('.001'): a.name = a.name[:-4]
# lighter texture for phones
for im in bpy.data.images:
    if 'lash' in im.name.lower() or 'lash' in im.filepath.lower(): im.scale(128, 128)
    elif im.size[0] > 1024: im.scale(1024, 1024)
for pb in tgt.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
bpy.ops.object.select_all(action='DESELECT'); tgt.select_set(True)
for m in mesh: m.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True, export_image_format='JPEG', export_jpeg_quality=85)
print('exported', [a.name for a in bpy.data.actions])
