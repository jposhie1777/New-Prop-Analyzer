extends Control
# Mobile ARPG HUD, drawn by hand: joystick left, skill wheel right, orbs, boss bar, minimap, quest.
var main: Node3D
var font: Font
const GOLD := Color(0.86, 0.68, 0.38)
const GOLD_D := Color(0.45, 0.32, 0.16)

func _ready() -> void:
	font = ThemeDB.fallback_font
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func txt(p: Vector2, s: String, size: int, col := Color.WHITE, align := HORIZONTAL_ALIGNMENT_LEFT, w := -1.0) -> void:
	draw_string_outline(font, p, s, align, w, size, 4, Color(0, 0, 0, 0.85))
	draw_string(font, p, s, align, w, size, col)

func frame_circle(c: Vector2, r: float, fill: Color) -> void:
	draw_circle(c, r + 2.5, Color(0.05, 0.03, 0.02, 0.9))
	draw_circle(c, r, fill)
	draw_arc(c, r + 1.2, 0, TAU, 48, GOLD_D, 2.4, true)
	draw_arc(c, r + 2.6, 0, TAU, 48, GOLD, 1.0, true)

func orb(c: Vector2, r: float, frac: float, col: Color, label: String) -> void:
	draw_circle(c, r + 4, Color(0.05, 0.03, 0.02, 0.95))
	draw_circle(c, r, Color(0.06, 0.05, 0.06))
	# liquid fill: horizontal slices of the circle below the level
	var top := c.y + r - 2 * r * frac
	var y := c.y - r
	while y < c.y + r:
		if y >= top:
			var dy := y - c.y; var hw := sqrt(max(0.0, r * r - dy * dy))
			var shade := 1.0 - (y - top) / (2 * r) * 0.55
			draw_line(Vector2(c.x - hw, y), Vector2(c.x + hw, y), col * shade, 1.2)
		y += 1.0
	draw_circle(c + Vector2(-r * 0.3, -r * 0.35), r * 0.28, Color(1, 1, 1, 0.12))
	draw_arc(c, r + 1.5, 0, TAU, 64, GOLD_D, 3.0, true)
	draw_arc(c, r + 3.5, 0, TAU, 64, GOLD, 1.2, true)
	txt(c + Vector2(-r, 5), label, 12, Color(1, 1, 1, 0.95), HORIZONTAL_ALIGNMENT_CENTER, r * 2)

func icon(kind: String, c: Vector2, s: float, col := GOLD) -> void:
	match kind:
		"sword":
			draw_line(c + Vector2(-s, s), c + Vector2(s * 0.8, -s * 0.8), col, 3.5)
			draw_line(c + Vector2(-s * 0.75, s * 0.15), c + Vector2(-s * 0.15, s * 0.75), col, 3)
		"fire":
			var pts := PackedVector2Array([c + Vector2(0, -s), c + Vector2(s * 0.6, 0), c + Vector2(s * 0.45, s * 0.7), c + Vector2(0, s), c + Vector2(-s * 0.45, s * 0.7), c + Vector2(-s * 0.6, 0.1 * s), c + Vector2(-s * 0.15, -s * 0.2)])
			draw_colored_polygon(pts, Color(1, 0.5, 0.15)); draw_circle(c + Vector2(0, s * 0.45), s * 0.3, Color(1, 0.9, 0.4))
		"shield":
			var pts := PackedVector2Array([c + Vector2(-s * 0.8, -s * 0.8), c + Vector2(s * 0.8, -s * 0.8), c + Vector2(s * 0.7, s * 0.1), c + Vector2(0, s), c + Vector2(-s * 0.7, s * 0.1)])
			draw_colored_polygon(pts, Color(0.55, 0.7, 1.0)); draw_line(c + Vector2(0, -s * 0.7), c + Vector2(0, s * 0.8), Color(1, 1, 1, 0.8), 2)
		"whirl":
			for k in 3: draw_arc(c, s * (0.4 + k * 0.28), k * 2.1, k * 2.1 + 3.6, 16, col, 2.4, true)
		"leap":
			draw_line(c + Vector2(-s, s * 0.7), c + Vector2(0, -s * 0.8), col, 3); draw_line(c + Vector2(0, -s * 0.8), c + Vector2(s, s * 0.7), col, 3)
			draw_line(c + Vector2(-s, s * 0.8), c + Vector2(s, s * 0.8), Color(1, 0.6, 0.2), 2)
		"potion":
			draw_circle(c + Vector2(0, s * 0.25), s * 0.65, Color(0.85, 0.1, 0.12)); draw_rect(Rect2(c + Vector2(-s * 0.2, -s * 0.85), Vector2(s * 0.4, s * 0.6)), Color(0.8, 0.75, 0.7))
			draw_circle(c + Vector2(-s * 0.2, s * 0.05), s * 0.15, Color(1, 1, 1, 0.5))
		"star":
			var pts := PackedVector2Array()
			for k in 10:
				var a := -PI / 2 + k * PI / 5; var rr := s if k % 2 == 0 else s * 0.45; pts.append(c + Vector2(cos(a), sin(a)) * rr)
			draw_colored_polygon(pts, Color(1, 0.8, 0.3))

func skill(c: Vector2, r: float, kind: String, cd: float, cd_txt := "", glow := false) -> void:
	if glow:
		for k in 6: draw_circle(c, r + 10 - k * 1.5, Color(1, 0.55, 0.15, 0.05 + k * 0.025))
	frame_circle(c, r, Color(0.14, 0.06, 0.05, 0.92))
	icon(kind, c, r * 0.5)
	if cd > 0:
		var pts := PackedVector2Array([c])
		for k in 33: var a := -PI / 2 + TAU * cd * k / 32.0; pts.append(c + Vector2(cos(a), sin(a)) * r)
		draw_colored_polygon(pts, Color(0, 0, 0, 0.62))
		txt(c + Vector2(-r, 6), cd_txt, 15, Color.WHITE, HORIZONTAL_ALIGNMENT_CENTER, r * 2)

func bar(r: Rect2, frac: float, col: Color, back := Color(0.08, 0.03, 0.03, 0.9)) -> void:
	draw_rect(r.grow(1.5), Color(0, 0, 0, 0.9)); draw_rect(r, back)
	draw_rect(Rect2(r.position, Vector2(r.size.x * frac, r.size.y)), col)
	draw_rect(Rect2(r.position, Vector2(r.size.x * frac, r.size.y * 0.4)), Color(1, 1, 1, 0.14))
	draw_rect(r.grow(1.5), GOLD_D, false, 1.0)

func _draw() -> void:
	var W := size.x; var H := size.y
	if main == null or main.cam == null: return
	var cam: Camera3D = main.cam
	# enemy health bars over heads
	for e in main.enemies:
		var n: Node3D = e[0]; var p: Vector3 = n.global_position + Vector3(0, e[1] + 0.25, 0)
		if cam.is_position_behind(p): continue
		var sp := cam.unproject_position(p); var w := 54.0 if e[3] else 30.0
		bar(Rect2(sp - Vector2(w / 2, 0), Vector2(w, 3.5 if not e[3] else 5)), e[2], Color(0.8, 0.1, 0.08))
	# --- top left: portrait, level, buffs
	frame_circle(Vector2(30, 30), 21, Color(0.2, 0.12, 0.08))
	icon("sword", Vector2(30, 30), 10)
	draw_circle(Vector2(46, 46), 8, Color(0.1, 0.05, 0.03)); draw_arc(Vector2(46, 46), 8, 0, TAU, 24, GOLD, 1.2, true)
	txt(Vector2(38, 50), "47", 10, Color(1, 0.9, 0.7), HORIZONTAL_ALIGNMENT_CENTER, 16)
	txt(Vector2(58, 22), "Kaelen", 13, Color(1, 0.92, 0.8))
	txt(Vector2(58, 37), "Crusader · Paragon 112", 10, GOLD)
	for i in 4:
		var bc := Vector2(64 + i * 18, 52); draw_rect(Rect2(bc - Vector2(7, 7), Vector2(14, 14)), [Color(0.6, 0.15, 0.1), Color(0.2, 0.4, 0.7), Color(0.6, 0.5, 0.15), Color(0.3, 0.55, 0.25)][i]); draw_rect(Rect2(bc - Vector2(7, 7), Vector2(14, 14)), GOLD_D, false, 1)
	# --- top centre: elite boss bar
	var bw := 260.0; var bx := W / 2 - bw / 2
	txt(Vector2(bx, 20), "GRAVEWARDEN VORATH", 13, Color(1, 0.75, 0.45), HORIZONTAL_ALIGNMENT_CENTER, bw)
	bar(Rect2(bx, 26, bw, 9), 0.62, Color(0.75, 0.08, 0.06))
	txt(Vector2(bx, 48), "Elite · Molten · Vampiric", 10, Color(0.9, 0.55, 0.4), HORIZONTAL_ALIGNMENT_CENTER, bw)
	# --- top right: minimap, quest tracker, menu icons
	var mc := Vector2(W - 52, 50)
	draw_circle(mc, 40, Color(0.06, 0.05, 0.05, 0.85))
	draw_rect(Rect2(mc + Vector2(-6, -36), Vector2(12, 64)), Color(0.25, 0.22, 0.2, 0.9))
	draw_rect(Rect2(mc + Vector2(-30, -26), Vector2(60, 8)), Color(0.25, 0.22, 0.2, 0.9))
	for d in [Vector2(-4, -8), Vector2(5, -10), Vector2(-9, -14), Vector2(10, -16), Vector2(1, -19)]: draw_circle(mc + d, 2.2, Color(0.9, 0.2, 0.15))
	draw_circle(mc + Vector2(1, -24), 3.4, Color(1, 0.55, 0.1))
	draw_colored_polygon(PackedVector2Array([mc + Vector2(0, -5), mc + Vector2(4, 4), mc + Vector2(-4, 4)]), Color(1, 0.9, 0.5))
	draw_arc(mc, 40, 0, TAU, 64, GOLD_D, 3, true); draw_arc(mc, 42, 0, TAU, 64, GOLD, 1, true)
	txt(mc + Vector2(-70, 54), "Ashen Crypt · Lv 47", 10, GOLD, HORIZONTAL_ALIGNMENT_CENTER, 140)
	var qx := W - 216.0
	draw_rect(Rect2(qx - 6, 112, 210, 52), Color(0, 0, 0, 0.4))
	txt(Vector2(qx, 128), "◆ The Hollow King", 12, Color(1, 0.8, 0.4))
	txt(Vector2(qx, 144), "Slay the Gravewarden  0/1", 11, Color(0.92, 0.9, 0.86))
	txt(Vector2(qx, 158), "Cleanse the braziers  4/6", 11, Color(0.7, 0.68, 0.64))
	for i in 3:
		var ic := Vector2(W - 120 - i * 30, 18); frame_circle(ic, 11, Color(0.12, 0.08, 0.06, 0.9))
		icon(["star", "shield", "potion"][i], ic, 6)
	# --- bottom left: joystick
	var jc := Vector2(92, H - 92)
	draw_circle(jc, 56, Color(0, 0, 0, 0.25)); draw_arc(jc, 56, 0, TAU, 64, Color(1, 1, 1, 0.22), 2, true)
	for k in 4: var a := k * PI / 2; draw_colored_polygon(PackedVector2Array([jc + Vector2(cos(a), sin(a)) * 50, jc + Vector2(cos(a + 0.12), sin(a + 0.12)) * 43, jc + Vector2(cos(a - 0.12), sin(a - 0.12)) * 43]), Color(1, 1, 1, 0.3))
	var kc := jc + Vector2(16, -18); draw_circle(kc, 24, Color(0.15, 0.12, 0.1, 0.75)); draw_arc(kc, 24, 0, TAU, 48, GOLD, 1.8, true)
	# --- bottom: orbs either side of the skill area, XP bar
	orb(Vector2(206, H - 46), 32, 0.72, Color(0.75, 0.07, 0.06), "18.2k")
	orb(Vector2(W - 330, H - 40), 26, 0.48, Color(0.15, 0.3, 0.85), "Wrath")
	bar(Rect2(246, H - 9, W - 600, 4), 0.37, Color(0.85, 0.6, 0.2), Color(0.08, 0.06, 0.03, 0.9))
	txt(Vector2(246, H - 13), "XP 37%", 9, GOLD)
	# --- bottom right: attack + skill wheel, potion, ultimate
	var ac := Vector2(W - 70, H - 70)
	for k in 5: draw_circle(ac, 48 - k * 2, Color(1, 0.5, 0.1, 0.03 + k * 0.02))
	frame_circle(ac, 40, Color(0.25, 0.07, 0.04, 0.95)); icon("sword", ac, 20, Color(1, 0.85, 0.55))
	var skills := [["fire", 0.0, ""], ["whirl", 0.55, "4"], ["shield", 0.0, ""], ["leap", 0.8, "9"]]
	for i in 4:
		var a := PI - i * (PI / 2) / 3.0
		skill(ac + Vector2(cos(a), -sin(a)) * 78, 21, skills[i][0], skills[i][1], skills[i][2])
	skill(ac + Vector2(-150, 8), 19, "star", 0.0, "", true)
	txt(ac + Vector2(-180, 42), "ULTIMATE", 9, Color(1, 0.75, 0.4), HORIZONTAL_ALIGNMENT_CENTER, 60)
	skill(ac + Vector2(-150, -58), 16, "potion", 0.0)
	txt(ac + Vector2(-160, -34), "x8", 10, Color.WHITE, HORIZONTAL_ALIGNMENT_CENTER, 20)
	# --- left: chat / loot feed
	var fy := H - 178.0
	for line in [["Kaelen picked up ", "Ember Sigil", Color(0.55, 0.75, 1.0)], ["Brann: ", "pull the elite to the circle", Color(0.85, 0.85, 0.8)], ["Legendary! ", "Ashbringer", Color(1.0, 0.6, 0.2)]]:
		txt(Vector2(14, fy), line[0], 10, Color(0.75, 0.72, 0.68)); txt(Vector2(14 + font.get_string_size(line[0], 0, -1, 10).x, fy), line[1], 10, line[2]); fy += 14
