extends Node3D
# Mock-up of an original dark-fantasy mobile action RPG: a crypt courtyard mid-fight.
# Everything is built in code so it can run headless and be screenshotted.

const T := "res://assets/town/"
var cam: Camera3D
var hero: Node3D
var enemies: Array = []      # [node, height, hp 0..1, elite]
var lights: Array = []       # flickering braziers
var floats: Array = []       # damage numbers
var frame := 0
var shot := ""
var ui: Control

func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 0: shot = args[0]
	_environment()
	_ground()
	_walls()
	_props()
	_braziers()
	_rune_circle(Vector3(0, 0.02, -4.2), 3.2, Color(1.0, 0.15, 0.05))
	_hero()
	_enemies()
	_spell()
	_loot(Vector3(2.6, 0, -0.9))
	_damage_numbers()
	_camera()
	_ui()

# ---------- mood: dark, warm firelight against cold blue, fog, glow ----------
func _environment() -> void:
	var we := WorldEnvironment.new(); var e := Environment.new()
	e.background_mode = Environment.BG_COLOR; e.background_color = Color(0.02, 0.02, 0.035)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR; e.ambient_light_color = Color(0.32, 0.36, 0.5); e.ambient_light_energy = 0.55
	e.tonemap_mode = Environment.TONE_MAPPER_ACES; e.tonemap_exposure = 1.05
	e.glow_enabled = true; e.glow_intensity = 0.9; e.glow_bloom = 0.08; e.glow_hdr_threshold = 0.9
	e.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
	e.fog_enabled = true; e.fog_light_color = Color(0.09, 0.08, 0.12); e.fog_density = 0.018
	e.adjustment_enabled = true; e.adjustment_contrast = 1.12; e.adjustment_saturation = 0.92
	we.environment = e; add_child(we)
	var moon := DirectionalLight3D.new(); moon.light_color = Color(0.55, 0.62, 0.9); moon.light_energy = 0.55
	moon.rotation_degrees = Vector3(-58, 35, 0); moon.shadow_enabled = true; add_child(moon)

func _mat(tex: String, tint := Color.WHITE, uv := Vector3.ONE, nrm := "", rough := 0.9) -> StandardMaterial3D:
	var m := StandardMaterial3D.new(); m.albedo_texture = load(T + tex); m.albedo_color = tint
	m.uv1_scale = uv; m.roughness = rough
	if nrm != "": m.normal_enabled = true; m.normal_texture = load(T + nrm); m.normal_scale = 1.2
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return m

func _ground() -> void:
	var g := MeshInstance3D.new(); var pm := PlaneMesh.new(); pm.size = Vector2(60, 60); g.mesh = pm
	g.material_override = _mat("T_RockTrim_BaseColor.jpg", Color(0.55, 0.52, 0.5), Vector3(14, 14, 1), "T_RockTrim_Normal.jpg")
	add_child(g)
	# a cracked flagstone path through the middle
	var p := MeshInstance3D.new(); var pp := PlaneMesh.new(); pp.size = Vector2(6, 40); p.mesh = pp; p.position = Vector3(0, 0.01, -4)
	p.material_override = _mat("PathRocks_Diffuse.jpg", Color(0.5, 0.47, 0.45), Vector3(2, 12, 1))
	add_child(p)

func _box(size: Vector3, pos: Vector3, mat: Material, rot := 0.0) -> MeshInstance3D:
	var b := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = size; b.mesh = bm
	b.position = pos; b.rotation.y = rot; b.material_override = mat; add_child(b); return b

func _walls() -> void:
	var brick := _mat("T_UnevenBrick_BaseColor.jpg", Color(0.5, 0.46, 0.44), Vector3(3, 2, 1), "T_UnevenBrick_Normal.jpg")
	var trim := _mat("T_RockTrim_BaseColor.jpg", Color(0.45, 0.43, 0.42), Vector3(2, 1, 1), "T_RockTrim_Normal.jpg")
	# back wall with broken tops, side walls, pillars along the path
	var hs := [4.5, 3.8, 5.2, 2.6, 4.8, 5.4, 3.2, 4.4]
	for i in 8:
		var x := -14.0 + i * 4.0; var h: float = hs[i]
		_box(Vector3(4, h, 1.2), Vector3(x, h / 2, -13), brick)
		_box(Vector3(4.2, 0.4, 1.5), Vector3(x, 0.2, -12.9), trim)
	for side in [-1, 1]:
		for i in 5:
			var h := 3.0 + fmod(i * 1.7, 2.4)
			_box(Vector3(1.2, h, 4), Vector3(side * 11.5, h / 2, -10 + i * 4.0), brick)
		for i in 4:
			var z := -9.0 + i * 4.0; var h := 5.5 if i % 2 == 0 else 2.2
			_box(Vector3(0.9, h, 0.9), Vector3(side * 4.2, h / 2, z), trim)
			_box(Vector3(1.3, 0.35, 1.3), Vector3(side * 4.2, 0.17, z), trim)
	# a great gate in the back wall
	_box(Vector3(5, 7, 1.4), Vector3(0, 3.5, -13.4), brick)
	var dark := StandardMaterial3D.new(); dark.albedo_color = Color(0, 0, 0); dark.emission_enabled = true; dark.emission = Color(0.6, 0.05, 0.02); dark.emission_energy_multiplier = 0.4
	_box(Vector3(2.6, 4.2, 0.2), Vector3(0, 2.1, -12.65), dark)

func _glb(path: String) -> Node3D:
	var s: PackedScene = load(path); return s.instantiate()

func _props() -> void:
	var spots := [[Vector3(-8.5, 0, -6), "Barrel.gltf", 0.9], [Vector3(-9, 0, -4.6), "Crate_Wooden.gltf", 1.0], [Vector3(8.8, 0, -7.5), "Barrel.gltf", 0.9],
		[Vector3(9.4, 0, 2), "Rock_Medium_1.gltf", 1.6], [Vector3(-9.6, 0, 3), "Rock_Medium_2.gltf", 1.8], [Vector3(-7, 0, -11), "DeadTree_4.gltf", 1.6], [Vector3(7.5, 0, -11.5), "DeadTree_4.gltf", 1.3]]
	for s in spots:
		var n := _glb(T + s[1]); n.position = s[0]; n.scale = Vector3.ONE * s[2]; n.rotation.y = s[0].x; add_child(n)
	# bones and rubble scattered on the floor
	var bone := StandardMaterial3D.new(); bone.albedo_color = Color(0.42, 0.39, 0.34); bone.roughness = 0.8
	var rng := RandomNumberGenerator.new(); rng.seed = 7
	for i in 18:
		var b := MeshInstance3D.new(); var c := CapsuleMesh.new(); c.radius = 0.04; c.height = rng.randf_range(0.25, 0.6); b.mesh = c
		b.position = Vector3(rng.randf_range(-10, 10), 0.04, rng.randf_range(-11, 6)); b.rotation = Vector3(PI / 2, rng.randf() * TAU, 0); b.material_override = bone; add_child(b)
	var rub := _mat("Rocks_Diffuse.jpg", Color(0.5, 0.48, 0.46))
	for i in 26:
		var r := MeshInstance3D.new(); var sm := SphereMesh.new(); var s := rng.randf_range(0.08, 0.26); sm.radius = s; sm.height = s * 0.9; r.mesh = sm
		r.position = Vector3(rng.randf_range(-11, 11), s * 0.25, rng.randf_range(-12, 7)); r.material_override = rub; add_child(r)

func _fire(pos: Vector3, size := 1.0) -> void:
	var p := CPUParticles3D.new(); p.position = pos; p.amount = 60; p.lifetime = 0.7; p.preprocess = 1.0
	var q := QuadMesh.new(); q.size = Vector2(0.35, 0.35) * size; p.mesh = q
	var m := StandardMaterial3D.new(); m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES; m.vertex_color_use_as_albedo = true; m.albedo_texture = _soft_dot(); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	q.material = m
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE; p.emission_sphere_radius = 0.18 * size
	p.direction = Vector3.UP; p.spread = 12; p.gravity = Vector3(0, 2.5, 0); p.initial_velocity_min = 0.6; p.initial_velocity_max = 1.4
	p.scale_amount_min = 0.6; p.scale_amount_max = 1.4
	var gr := Gradient.new(); gr.set_color(0, Color(1.6, 0.9, 0.3, 1)); gr.add_point(0.4, Color(1.2, 0.35, 0.05, 0.8)); gr.set_color(gr.get_point_count() - 1, Color(0.2, 0.02, 0.0, 0)); p.color_ramp = gr
	add_child(p)

var _dot: Texture2D
func _soft_dot() -> Texture2D:
	if _dot: return _dot
	var g := GradientTexture2D.new(); g.fill = GradientTexture2D.FILL_RADIAL; g.fill_from = Vector2(0.5, 0.5); g.fill_to = Vector2(1, 0.5)
	var gr := Gradient.new(); gr.set_color(0, Color(1, 1, 1, 1)); gr.set_color(1, Color(1, 1, 1, 0)); g.gradient = gr; _dot = g; return g

func _braziers() -> void:
	var stone := _mat("T_RockTrim_BaseColor.jpg", Color(0.35, 0.33, 0.32), Vector3(1, 1, 1), "T_RockTrim_Normal.jpg")
	for pos in [Vector3(-4.2, 0, -5), Vector3(4.2, 0, -5), Vector3(-4.2, 0, 3), Vector3(4.2, 0, 3), Vector3(-2.6, 0, -11.8), Vector3(2.6, 0, -11.8)]:
		var b := MeshInstance3D.new(); var c := CylinderMesh.new(); c.top_radius = 0.42; c.bottom_radius = 0.28; c.height = 1.1; b.mesh = c
		b.position = pos + Vector3(0, 0.55, 0) + (Vector3(0, 0, 0) if pos.z > -11 else Vector3.ZERO)
		if abs(pos.x) > 4: b.position.x += sign(pos.x) * 0.0
		b.material_override = stone; add_child(b)
		_fire(pos + Vector3(0, 1.2, 0), 1.1)
		var l := OmniLight3D.new(); l.position = pos + Vector3(0, 1.8, 0); l.light_color = Color(1.0, 0.55, 0.22); l.light_energy = 2.4; l.omni_range = 8.5; l.omni_attenuation = 1.4
		add_child(l); lights.append(l)

func _ring_shader(col: Color, runes := true) -> ShaderMaterial:
	var sh := Shader.new()
	sh.code = """shader_type spatial; render_mode unshaded, blend_add, cull_disabled, depth_draw_never;
uniform vec4 col; uniform float runes;
void fragment(){ vec2 p = UV * 2.0 - 1.0; float r = length(p); float a = atan(p.y, p.x);
 float ring = smoothstep(0.03, 0.0, abs(r - 0.92)) + smoothstep(0.02, 0.0, abs(r - 0.78)) * 0.8;
 float glyph = runes * step(0.78, r) * step(r, 0.92) * step(0.55, fract(a * 6.0)) * step(fract(a * 24.0), 0.6) * 0.6;
 float inner = runes * smoothstep(0.015, 0.0, abs(r - 0.45)) * 0.7 + runes * smoothstep(0.02, 0.0, abs(abs(p.x) + abs(p.y) * 0.58 - 0.62)) * step(r, 0.78) * 0.5;
 float fill = (1.0 - runes) * smoothstep(1.0, 0.2, r) * 0.25;
 float v = (ring + glyph + inner + fill) * step(r, 1.0);
 ALBEDO = col.rgb * 2.2; ALPHA = v; }"""
	var m := ShaderMaterial.new(); m.shader = sh; m.set_shader_parameter("col", col); m.set_shader_parameter("runes", 1.0 if runes else 0.0); return m

func _rune_circle(pos: Vector3, r: float, col: Color) -> void:
	var c := MeshInstance3D.new(); var pm := PlaneMesh.new(); pm.size = Vector2(r * 2, r * 2); c.mesh = pm; c.position = pos
	c.material_override = _ring_shader(col); add_child(c)
	var l := OmniLight3D.new(); l.position = pos + Vector3(0, 0.6, 0); l.light_color = col; l.light_energy = 1.6; l.omni_range = r * 1.6; add_child(l)

func _play(n: Node, anim: String, at: float) -> void:
	var ap: AnimationPlayer = n.find_child("AnimationPlayer", true, false)
	if ap == null: return
	var names := ap.get_animation_list(); var pick := anim
	if not ap.has_animation(pick):
		for a in names: if a.to_lower().contains(anim.to_lower()): pick = a; break
	if not ap.has_animation(pick): pick = names[0]
	ap.play(pick); ap.seek(ap.current_animation_length * at, true); ap.pause()

func _fit(n: Node3D, height: float) -> void:
	var box := AABB(); var first := true
	for m in n.find_children("*", "MeshInstance3D", true, false):
		var mi := m as MeshInstance3D; var bb := mi.global_transform * mi.get_aabb()
		box = bb if first else box.merge(bb); first = false
	if box.size.y > 0: n.scale *= height / box.size.y

func _hero() -> void:
	hero = _glb("res://assets/warrior_mx.glb"); add_child(hero); hero.position = Vector3(0, 0, 0); hero.rotation.y = PI + 0.25
	_play(hero, "Sword_Regular_A", 0.42)
	var hb := AABB()
	for mm in hero.find_children("*", "MeshInstance3D", true, false): hb = hb.merge((mm as MeshInstance3D).get_aabb())
	for mm in hero.find_children("*", "MeshInstance3D", true, false):
		var mi := mm as MeshInstance3D
		for si in mi.mesh.get_surface_count(): var mt = mi.mesh.surface_get_material(si); print("HMAT ", mi.name, " ", mt, " ", (mt.albedo_texture if mt is BaseMaterial3D else null), " ", (mt.albedo_color if mt is BaseMaterial3D else null))
	print("HERO aabb ", hb, " meshes ", hero.find_children("*", "MeshInstance3D", true, false).size(), " scale ", hero.scale)
	# a weapon trail arc and a holy shield glow around the hero
	var arc := MeshInstance3D.new(); var tm := TorusMesh.new(); tm.inner_radius = 1.25; tm.outer_radius = 1.45; tm.rings = 48; arc.mesh = tm
	arc.position = Vector3(-0.3, 1.0, -0.9); arc.rotation = Vector3(0.25, 0.4, 0); arc.scale = Vector3(0.8, 0.1, 0.55)
	var am := StandardMaterial3D.new(); am.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; am.blend_mode = BaseMaterial3D.BLEND_MODE_ADD; am.albedo_color = Color(1.0, 0.75, 0.35, 0.25); am.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	arc.material_override = am; add_child(arc)
	var hl := OmniLight3D.new(); hl.position = Vector3(0.3, 2.6, 1.6); hl.light_color = Color(1, 0.88, 0.7); hl.light_energy = 2.6; hl.omni_range = 5; add_child(hl)
	var rim := OmniLight3D.new(); rim.position = Vector3(-0.6, 2.2, -1.2); rim.light_color = Color(0.5, 0.65, 1.0); rim.light_energy = 2.0; rim.omni_range = 3.5; add_child(rim)
	_hold("RightHand", "res://assets/hold/Sword_Bronze.gltf", 1.0, Vector3(-PI / 2, 0, 0))
	_hold("LeftHand", "res://assets/hold/Shield_Wooden.gltf", 0.72, Vector3(PI / 2, 0, 0))
	var ring := MeshInstance3D.new(); var pm := PlaneMesh.new(); pm.size = Vector2(1.6, 1.6); ring.mesh = pm; ring.position = Vector3(0, 0.03, 0)
	ring.material_override = _ring_shader(Color(0.5, 0.4, 0.18), false); add_child(ring)

func _hold(bone: String, path: String, h: float, rot: Vector3) -> void:
	var sk: Skeleton3D = hero.find_child("Skeleton3D", true, false)
	if sk == null: return
	var bi := -1
	for i in sk.get_bone_count(): if sk.get_bone_name(i).ends_with(bone): bi = i; break
	if bi < 0: return
	var at := BoneAttachment3D.new(); sk.add_child(at); at.bone_idx = bi
	var it := _glb(path); var holder := Node3D.new(); holder.add_child(it); at.add_child(holder)
	var box := AABB(); var first := true
	for m in it.find_children("*", "MeshInstance3D", true, false): var bb := (m as MeshInstance3D).get_aabb(); box = bb if first else box.merge(bb); first = false
	var big: float = max(box.size.x, max(box.size.y, box.size.z)); it.scale = Vector3.ONE * (h / big)
	holder.scale = Vector3.ONE / sk.global_transform.basis.get_scale().x; holder.rotation = rot

func _enemy(path: String, pos: Vector3, h: float, anim: String, at: float, tint: Color, hp: float, elite := false) -> void:
	var n := _glb(path); add_child(n); n.position = pos; n.look_at_from_position(pos, Vector3(0, pos.y, 0) + (pos - Vector3(0, pos.y, 0)) * 2.0, Vector3.UP)
	_fit(n, h); _play(n, anim, at)
	for m in n.find_children("*", "MeshInstance3D", true, false):
		var mi := m as MeshInstance3D
		for s in mi.get_surface_override_material_count():
			var base := mi.mesh.surface_get_material(s)
			if base is StandardMaterial3D:
				var c: StandardMaterial3D = base.duplicate(); c.albedo_color = c.albedo_color * tint; c.roughness = 0.75
				if elite: c.rim_enabled = true; c.rim = 0.6; c.rim_tint = 0.2
				mi.set_surface_override_material(s, c)
	enemies.append([n, h, hp, elite])

func _enemies() -> void:
	var sk := "res://assets/mobs/orc_skull.glb"
	_enemy(sk, Vector3(-1.4, 0, -2.0), 1.75, "Weapon", 0.5, Color(0.55, 0.6, 0.55), 0.35)
	_enemy(sk, Vector3(1.2, 0, -2.3), 1.7, "Punch", 0.3, Color(0.6, 0.58, 0.52), 0.7)
	_enemy(sk, Vector3(-2.8, 0, -3.6), 1.8, "Walk", 0.2, Color(0.5, 0.55, 0.6), 1.0)
	_enemy(sk, Vector3(2.9, 0, -4.4), 1.75, "Run", 0.6, Color(0.6, 0.55, 0.5), 0.9)
	_enemy("res://assets/mobs/ghost_skull.glb", Vector3(-3.6, 1.0, -6.2), 1.6, "Flying_Idle", 0.3, Color(0.6, 0.9, 1.1), 1.0)
	_enemy("res://assets/mobs/ghost_skull.glb", Vector3(3.8, 1.2, -7.0), 1.6, "Headbutt", 0.4, Color(0.6, 0.9, 1.1), 0.8)
	_enemy("res://assets/mobs/demon.glb", Vector3(0.3, 0, -5.4), 3.4, "Weapon", 0.25, Color(0.5, 0.3, 0.3), 0.62, true)

func _spell() -> void:
	# a fire nova bursting at the hero's sword hit, plus embers over the fight
	var p := CPUParticles3D.new(); p.position = Vector3(-1.2, 1.1, -1.9); p.amount = 70; p.lifetime = 0.45; p.preprocess = 0.25; p.explosiveness = 0.0
	var q := QuadMesh.new(); q.size = Vector2(0.28, 0.28); p.mesh = q
	var m := StandardMaterial3D.new(); m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD; m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.vertex_color_use_as_albedo = true; m.albedo_texture = _soft_dot(); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; q.material = m
	p.direction = Vector3(0, 0.3, -1); p.spread = 70; p.gravity = Vector3(0, -1, 0); p.initial_velocity_min = 1; p.initial_velocity_max = 3.2
	var gr := Gradient.new(); gr.set_color(0, Color(2.0, 1.4, 0.6, 1)); gr.set_color(1, Color(1.0, 0.2, 0.02, 0)); p.color_ramp = gr; add_child(p)
	var l := OmniLight3D.new(); l.position = Vector3(-1.1, 1.3, -1.8); l.light_color = Color(1, 0.6, 0.25); l.light_energy = 2.5; l.omni_range = 5; add_child(l)
	var e := CPUParticles3D.new(); e.position = Vector3(0, 0.3, -4); e.amount = 90; e.lifetime = 5; e.preprocess = 5
	var eq := QuadMesh.new(); eq.size = Vector2(0.06, 0.06); eq.material = m; e.mesh = eq
	e.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX; e.emission_box_extents = Vector3(9, 0.2, 8); e.gravity = Vector3(0.2, 0.35, 0); e.initial_velocity_min = 0.1; e.initial_velocity_max = 0.4
	var eg := Gradient.new(); eg.set_color(0, Color(1.5, 0.6, 0.2, 1)); eg.set_color(1, Color(1, 0.3, 0.1, 0)); e.color_ramp = eg; add_child(e)
	# the elite's slam warning on the floor
	var t := MeshInstance3D.new(); var pm := PlaneMesh.new(); pm.size = Vector2(5, 5); t.mesh = pm; t.position = Vector3(0.3, 0.03, -4.4)
	t.material_override = _ring_shader(Color(1, 0.08, 0.04), false); add_child(t)

func _loot(pos: Vector3) -> void:
	var beam := MeshInstance3D.new(); var c := CylinderMesh.new(); c.top_radius = 0.05; c.bottom_radius = 0.22; c.height = 3.2; beam.mesh = c; beam.position = pos + Vector3(0, 1.6, 0)
	var m := StandardMaterial3D.new(); m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD; m.albedo_color = Color(1.0, 0.5, 0.1, 0.5); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	beam.material_override = m; add_child(beam)
	var axe := _glb("res://assets/town/Barrel.gltf"); axe.queue_free()
	var item := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = Vector3(0.9, 0.08, 0.2); item.mesh = bm; item.position = pos + Vector3(0, 0.1, 0); item.rotation.y = 0.6
	var im := StandardMaterial3D.new(); im.albedo_color = Color(0.9, 0.6, 0.25); im.metallic = 0.8; im.roughness = 0.3; im.emission_enabled = true; im.emission = Color(1, 0.45, 0.1); im.emission_energy_multiplier = 0.8; item.material_override = im; add_child(item)
	var l := OmniLight3D.new(); l.position = pos + Vector3(0, 0.6, 0); l.light_color = Color(1, 0.55, 0.15); l.light_energy = 1.5; l.omni_range = 3; add_child(l)
	var lb := Label3D.new(); lb.text = "Ashbringer"; lb.position = pos + Vector3(0, 0.9, 0); lb.billboard = BaseMaterial3D.BILLBOARD_ENABLED; lb.font_size = 44; lb.outline_size = 10
	lb.modulate = Color(1.0, 0.6, 0.2); lb.pixel_size = 0.006; lb.no_depth_test = true; add_child(lb)

func _damage_numbers() -> void:
	var nums := [[Vector3(-1.2, 2.6, -2.0), "18,442", Color(1.0, 0.85, 0.2), 70], [Vector3(1.4, 2.4, -2.4), "6,120", Color(1, 1, 1), 46],
		[Vector3(1.9, 2.6, -4.6), "31,907", Color(1.0, 0.55, 0.15), 84], [Vector3(-2.8, 2.5, -3.8), "4,880", Color(1, 1, 1), 40]]
	for d in nums:
		var lb := Label3D.new(); lb.text = d[1]; lb.position = d[0]; lb.billboard = BaseMaterial3D.BILLBOARD_ENABLED; lb.font_size = d[3]; lb.outline_size = 14
		lb.modulate = d[2]; lb.outline_modulate = Color(0.15, 0.03, 0.0); lb.pixel_size = 0.005; lb.no_depth_test = true; add_child(lb)

func _camera() -> void:
	cam = Camera3D.new(); cam.fov = 44; add_child(cam)
	cam.position = Vector3(0.4, 8.0, 6.4); cam.look_at(Vector3(0, 0.6, -3.0), Vector3.UP)

func _ui() -> void:
	var cl := CanvasLayer.new(); add_child(cl)
	var vig := ColorRect.new(); vig.set_anchors_preset(Control.PRESET_FULL_RECT); vig.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sh := Shader.new(); sh.code = "shader_type canvas_item; void fragment(){ vec2 p = UV - 0.5; p.x *= 1.6; float v = smoothstep(0.35, 0.95, length(p)); COLOR = vec4(0.0, 0.0, 0.0, v * 0.75); }"
	var m := ShaderMaterial.new(); m.shader = sh; vig.material = m; cl.add_child(vig)
	ui = preload("res://ui.gd").new(); ui.set_anchors_preset(Control.PRESET_FULL_RECT); ui.main = self; cl.add_child(ui)

func _process(dt: float) -> void:
	frame += 1
	for i in lights.size():
		var l: OmniLight3D = lights[i]; l.light_energy = 2.2 + 0.35 * sin(frame * 0.37 + i * 1.7) + 0.2 * sin(frame * 0.91 + i)
	if ui: ui.queue_redraw()
	if shot != "" and frame == 45:
		var img := get_viewport().get_texture().get_image(); img.save_png(shot); get_tree().quit()
