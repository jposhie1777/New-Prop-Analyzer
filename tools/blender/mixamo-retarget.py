# Retarget Mixamo FBX clips (FBX 7.x) onto the Quaternius hero skeleton; writes hero_mx.glb.
# Run: python -I mixamo-retarget.py OUT.glb  (with the bpy module; edit U and SRC for the input files)
import bpy, sys
from mathutils import Quaternion, Vector, Matrix
U='/root/.claude/uploads/e7f45070-3673-5695-abe5-635ababa68f1/'
OUT=sys.argv[-1]
SRC=[('615ba1ed-Idle.fbx','Mx_Idle',False),('68adabb9-Walking.fbx','Mx_Walk',True)]
M={'Hips':'pelvis','Spine':'spine_01','Spine1':'spine_02','Spine2':'spine_03','Neck':'neck_01','Head':'Head'}
for s,t in (('Left','l'),('Right','r')):
    M.update({s+'Shoulder':'clavicle_'+t,s+'Arm':'upperarm_'+t,s+'ForeArm':'lowerarm_'+t,s+'Hand':'hand_'+t,
              s+'UpLeg':'thigh_'+t,s+'Leg':'calf_'+t,s+'Foot':'foot_'+t,s+'ToeBase':'ball_'+t})
    for f,g in (('Thumb','thumb'),('Index','index'),('Middle','middle'),('Ring','ring'),('Pinky','pinky')):
        for i in (1,2,3): M[f'{s}Hand{f}{i}']=f'{g}_0{i}_{t}'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/user/New-Prop-Analyzer/docs/aldenmere3d/models/hero/Superhero_Male_FullBody.gltf')
tgt=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
for o in list(bpy.data.objects):
    if o!=tgt: bpy.data.objects.remove(o)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
if tgt.animation_data: tgt.animation_data.action=None
for pb in tgt.pose.bones: pb.rotation_mode='QUATERNION'; pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0); pb.scale=(1,1,1)
TW=tgt.matrix_world.to_quaternion(); TWi=TW.inverted()
bones=sorted(tgt.data.bones,key=lambda b:len(b.parent_recursive))
trest={b.name:(tgt.matrix_world@b.matrix_local) for b in bones}
def wq(m): return m.to_quaternion()
scene=bpy.context.scene; scene.render.fps=30
for fn,name,inplace in SRC:
    before=set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=U+fn)
    new=[o for o in bpy.data.objects if o not in before]
    src=[o for o in new if o.type=='ARMATURE'][0]
    sa=src.animation_data.action; f0,f1=map(int,sa.frame_range)
    sb={b.name.split(':')[-1]:b for b in src.data.bones}
    srest={k:(src.matrix_world@b.matrix_local) for k,b in sb.items()}
    inv={v:k for k,v in M.items()}
    # per-bone alignment (rest direction of target -> rest direction of source)
    A={}
    for b in bones:
        k=inv.get(b.name)
        if not k: continue
        tdir=(trest[b.name].to_3x3()@Vector((0,1,0))); sdir=(srest[k].to_3x3()@Vector((0,1,0)))
        A[b.name]=tdir.rotation_difference(sdir)
    hipS=srest['Hips'].translation.z; hipT=trest['pelvis'].translation.z; k_h=hipT/hipS
    act=bpy.data.actions.new(name); tgt.animation_data_create(); tgt.animation_data.action=act
    for f in range(f0,f1+1):
        scene.frame_set(f)
        world={}
        for b in bones:
            k=inv.get(b.name); pw=world[b.parent.name] if b.parent else TW
            prest=trest[b.parent.name].to_quaternion() if b.parent else TW
            restrel=prest.inverted()@trest[b.name].to_quaternion()
            if k:
                cur=wq(src.matrix_world@src.pose.bones['mixamorig:'+k].matrix)
                w=(cur@wq(srest[k]).inverted())@A[b.name]@trest[b.name].to_quaternion()
                local=pw.inverted()@w
                pb=tgt.pose.bones[b.name]; pb.rotation_quaternion=restrel.inverted()@local
                pb.keyframe_insert('rotation_quaternion',frame=f-f0+1)
            else: w=pw@restrel
            world[b.name]=w
        # hips motion: scaled, in place for the walk (keep the bob)
        d=(src.matrix_world@src.pose.bones['mixamorig:Hips'].matrix).translation-srest['Hips'].translation
        d*=k_h
        if inplace: d.x=0; d.y=0
        pb=tgt.pose.bones['pelvis']; pb.location=trest['pelvis'].to_quaternion().inverted()@(d) if not tgt.data.bones['pelvis'].parent else (wq(trest['pelvis']).inverted()@d)
        pb.keyframe_insert('location',frame=f-f0+1)
    print('done',name,f0,f1,'hip ratio',round(k_h,3))
    for o in new: bpy.data.objects.remove(o)
    tgt.animation_data.action=None
    act.use_fake_user=True
for pb in tgt.pose.bones: pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
for a in list(bpy.data.actions):
    if not a.name.startswith('Mx_'): bpy.data.actions.remove(a)
bpy.ops.object.select_all(action='DESELECT'); tgt.select_set(True); bpy.context.view_layer.objects.active=tgt
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_optimize_animation_size=True,export_def_bones=False)
print('exported')
