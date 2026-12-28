# Godot mobile ARPG mock-up

A visual mock-up (not a playable game yet) of an original dark-fantasy mobile action RPG, built in Godot 4.5 (Compatibility renderer, so it can also export to the web).

- `main.gd` builds the whole scene in code: crypt courtyard, braziers with firelight, rune circle, elite slam warning, fire burst, legendary loot beam, damage numbers.
- `ui.gd` draws the phone HUD: joystick, attack button and skill wheel with cooldowns, ultimate, potion, health and resource orbs, boss bar, minimap, quest tracker, loot feed.
- Monsters are stand-ins (Quaternius); the hero is the Mixamo Paladin from Aldenmere.
- `tools-fixglb.py` re-saves textures inside a .glb (Godot rejects JPEGs with the colour profile Blender writes).

Render a screenshot (landscape iPhone, 2x):

    godot --headless --path . --import
    xvfb-run -a godot --path . --rendering-driver opengl3 --resolution 1704x786 -- shot.png
