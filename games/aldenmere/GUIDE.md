# Shards of Aldenmere: working guide

This is the full working guide for the game, for a new session picking up the work. Read it before changing anything.

## What it is

A solo, mobile-first fantasy action RPG that runs in the browser. It is served by GitHub Pages from this repo's `docs/` folder. The owner plays it on an iPhone, in Safari or Chrome, in portrait.

- **2D edition:** `docs/aldenmere/`, painted sprites on a canvas.
- **3D edition:** `docs/aldenmere3d/`, the same game code with a three.js renderer swapped in. This is the one the owner mostly plays.
- **Home page:** `docs/index.html` lists both editions plus the other game, *Crowns of Emberfall* (`docs/emberfall/`, a separate turn-based strategy game). All the game art lives in `docs/emberfall/art/`, which Aldenmere loads through `ART = '../emberfall/art/'`.
- **Cache busting:** the owner reloads with `?N` to get past the cache (for example `…/aldenmere3d/?29`). Tell them the next number after each deploy; the last one used was **29**. The build also stamps `?v=<time>` on every script.
- **Saves:** stored in `localStorage` on the phone, with save codes (`ALD2.…`) for backup. **Never break old saves.** Every data-shape change needs a migration in `Sim.load` or `ensureSpecs`; there are examples for bags, bars and professions.

## Source layout (`games/aldenmere/`)

| Path | What |
|---|---|
| `src/index.html` | Page, all CSS, script tags. Script order: `data, data2, zones2, world, sim, render2d, ui, prof, main`. |
| `src/js/data.js` | Core tables: `CLASSES`, `ABILITIES`, `BUFFS`, `MOBS`, `NPCS`, `QUESTS`, `AREAS`, `ZONES`, `TREES` (talents), `CONSUMABLES`, `DIFF`, `ALLY_KIT`, `WAYSTONES`, `RARES`, `WORLD_BOSSES`, `ZONE_EVENTS`, `XP_NEXT` / `MAX_LEVEL` (50), `BAG_N` / `BAG_KINDS` / `bagOf`, `genDungeons()`. |
| `src/js/data2.js` | Levels 21–50: new skills, talent tiers 7–11, `SIGNATURE_20`. Professions data: `PROFS`, `PROF_RANKS`, `MATS` ore/herb/hide/meat/fish/gem 1–5, `GEM_CUTS`, `ENCHANTS`, potions 2–5, mana, elixirs `el_*`, flasks (with `keep`), foods `food1–5`, whetstones. |
| `src/js/zones2.js` | The three newer zones, each with its town, NPCs, mobs (each carries a `look3` for 3D), quests, rares, world boss, events and waystones: **Frostspire** (lv 21–30), **Mirewood** (31–40), **The Dreadlands** (41–50). Also the endgame dungeons: rime, vault and crypt (normal); obsidian, lichvault and dragonmaw (Mythic+, `mythicDg`); eclipse (6-boss raid). Mythic+ constants: `MYTHIC_MAX` 20, `AFFIXES`, `MYTHIC_BASE`, `mythicMult`. |
| `src/js/world.js` | Map generation. `buildThornvale`, `buildEmberreach` and generic `buildWild(id)` (driven by `ZONES[id].gen`) build terrain, roads, lakes, forests with walkable trails, the town palisade, houses and decor. `buildDungeon` builds dungeons. |
| `src/js/sim.js` | The whole simulation (`Sim`): player creation, stats (`recalc`, `itemStats`), combat (`hurt`, abilities in `castAbility`), mobs, bosses and mechanics, AI party (`makeParty`, `spawnParty`, `updateAlly`), loot (`makeItem`), bags (`addItem`, `freeSlot`, `sortBags`, `splitBags`), stash, armory gear sets, talents and specs (`ensureSpecs`), bar sets, travel, waystones, save/load. |
| `src/js/prof.js` | Professions (`RECIPES`, gathering nodes, crafting, sockets, enchants, `profCatchUp`, which keeps profession skill at 6× level), the Mythic+ / raid UI (`UI.endgame`), and the **world map** (`REALM`, `UI.realm`) with fast travel. Most systems are added by wrapping `Sim` / `UI` methods at the bottom of the file. |
| `src/js/ui.js` | HUD and every panel (`UI`): player and target frames (`buffCell` shows stacks and countdowns), action bar (3 rows of 8, 24 slots) and utility row, character, bags (3 tabs × 32 slots), vendor, stash, talents, quest log, zone map, dungeon guide, trainer, NPC talk. |
| `src/js/render2d.js` | 2D renderer (`R2`). |
| `src/js/main.js` | Boot, input, menu, save/load UI, action-bar arranger. |
| `3d/render3d.js` | 3D renderer (ES module, replaces `render2d.js`). It sets `window.R2 = R3`. `LOOK` maps creatures to models (it also falls back to `MOBS[k].look3` and `NPCS[k].look3`). Detailed "HD" scenery comes from the `HDZ` table (towns, nature kit, flora per zone), `buildTownHD`, `natureKit` and `gatherNode`. |
| `3d/atmos.js` | Sky, day/night, fog, weather, particles (snow, ash, embers, pollen, fireflies) and the colour grade. Zones set `look.fx` and `look.grade`. |
| `3d/extra.css` | 3D-only CSS, inlined by the build. |
| `build.py` | Builds both editions and the home page into `docs/` (or into a folder you pass in). Models and three.js stay in `docs/aldenmere3d/{models,lib}`; the build stashes and restores them. |
| `tests/*.cjs` | Playwright tests. See below. |

The large 3D assets are only in `docs/aldenmere3d/models/` (`.glb` / `.gltf`, about 34 MB) and `docs/aldenmere3d/lib/` (three.js). They come from Quaternius packs (CC0) and Poly Haven textures (CC0), plus buildings made in Blender (`tools/blender/`). Credits are in `docs/aldenmere3d/CREDITS.txt`.

## Build, test, deploy

Use a scratch folder for test builds, outside the repo:

```bash
# build a test copy and serve it
python3 games/aldenmere/build.py $SCRATCH/webtest
(cd $SCRATCH/webtest && setsid nohup python3 -m http.server 8766 >/dev/null 2>&1 &)
until curl -s -o /dev/null http://localhost:8766/; do :; done
```

- **Restart the server after each build.** The build deletes and recreates the folder, which kills a server running inside it.
- **Run tests from the tests folder,** with the server up. They write screenshots into the current folder:
  - `node t-end.cjs [url] [warrior|mage|cleric|ranger]` is the big end-to-end test. It covers a level 50 hero, talents, all three new zones (walkability, NPCs, portals, nodes), all 142 recipes, sockets, consumables, Mythic+ keys and affixes, the raid, and save/load. It must end with `errors []`.
  - Use `http://localhost:8766/aldenmere/` for 2D and `http://localhost:8766/aldenmere3d/` for 3D.
  - `t-world.cjs [url]`: world events, world bosses, save codes.
  - `t-sets.cjs`: talent setups, bar sets, linked gear.
  - `t-bags.cjs`, `t-realm.cjs`, `t-bar.cjs`, `t-deb.cjs`, `t-ui.cjs`: bags, world map, action bar, debuff display, top-left frames.
  - `t-party.cjs`: AI party boss kill times per dungeon and difficulty (balance check).
  - `t-trees.cjs`: forest density and reachability per zone.
  - `t-hd.cjs zone '[[x,y],"areaKey"]'`: 3D screenshots at spots in a zone.
  - `node chk-keys.cjs`: data cross-reference check (missing mobs, art, quest targets).
- **3D in headless Chromium** needs `args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']`. The tests already pass these.
- **Look at the screenshots** after UI or visual changes. The phone viewport is 390×760.
- **Syntax-check** a file with `cp file.js /tmp/x.mjs && node --check /tmp/x.mjs`.
- **Deploy:** `python3 games/aldenmere/build.py` (no argument, so it builds into `docs/`). Commit `docs` and `games` on the working branch and push. GitHub Pages serves it. Then tell the owner the next `?N`.

## Balance reference (AI party, boss kill time, auto-attack tank and full party)

| Fight | Kill time |
|---|---|
| Halls of Rime, Normal | 107s |
| Halls of Rime, Mythic | 156s |
| Crypt of the Fallen Kings, Mythic, lv 47 | 186s |
| Mythic+ at +0 | about 183s |
| Raid bosses | about 228s |

- **Party damage:** `spawnParty` uses `dd = 1.35 × [1, 1.55, 2.2][diff]`, times the Mythic+ and raid factors.
- **Monster scaling:** `DIFF` gives monsters ×1 / 1.7 / 2.6 health. Mythic+ adds about 8% health and 6% damage per key level.

## Gotchas learned the hard way

- `package.json` at the repo root has `"type": "module"`, so Node test scripts must be `.cjs`.
- NPC keys and MOB keys share look-ups. Don't reuse a key; a past bug came from NPC `warden` colliding with MOB `warden`.
- `Sim.pay()` must only subtract the materials listed in the cost. An earlier version produced NaN material counts that saved as null.
- Bars are 24 slots: three rows of 8, with index 0 at bottom-left. `ensureSpecs` widens older 10-, 18- and 21-slot bars.
- Bags are one 96-slot array: gear 0–31, consumables 32–63, junk 64–95. Use `Sim.freeSlot(p, item)`, never `indexOf(null)`.
- Keep 2D and 3D working. Most code is shared; only `render2d.js` and `3d/*` differ.
- Mobile performance matters. Keep models light, with at most tens of thousands of polygons and textures of 2K or less.

## Rules from the owner and earlier sessions

- Don't use the deployer service account. The owner's Google Workspace is domain-restricted.
- Raw Mixamo files must never be published publicly (releases stay drafts).
- If a tool or classifier denies an action, don't work around it; tell the owner.
- Commit and push only to the session's working branch; don't open pull requests unless asked.
- The owner prefers being told plainly what changed and what to reload. They are not a programmer.

## Unreal Engine

The game can't run in Unreal. It is a web page, and Unreal no longer exports to the web. Unreal can be used as an **art tool**: make or adjust models in the Unreal Editor, export them as glTF (`.glb`) or FBX, then add them to `docs/aldenmere3d/models/` and map them in `render3d.js`:
- creatures go in `CHAR` / `LOOK` or a mob's `look3`
- props go through `cloneAsset`
- HD scenery goes in `natureKit` / `HDZ`

Unreal plugins usually talk to an editor running on the owner's own computer. A cloud session can only use them if they appear as tools in the session. Check whether they do; for a local-only plugin, the owner can run Claude Code on that computer instead. Check each Fab or Marketplace asset's licence allows use outside Unreal.

## Ideas not done yet

- Detailed (HD) town buildings in each zone's own style (they currently share the Thornvale kit).
- Real snow on Frostspire pine branches (currently a colour tint).
- A per-profession bag or larger consumables bag if 32 kinds fills up.
- Old "Pilot" tasks on the 3D look (post-processing quality levels, combat effects) were partly done; check `atmos.js` before redoing them.
