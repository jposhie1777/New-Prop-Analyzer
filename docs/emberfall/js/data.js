'use strict';
// ===== Static game data: factions, creatures, buildings, heroes, skills, spells, artifacts =====

const RES = ['gold', 'wood', 'ore', 'crystal'];
const RES_ICON = { gold: '🪙', wood: '🪵', ore: '🪨', crystal: '💎' };
const RES_NAME = { gold: 'Gold', wood: 'Wood', ore: 'Ore', crystal: 'Crystal' };

const PLAYER_COLORS = ['#3d7ff0', '#e0453a'];
const NEUTRAL_COLOR = '#9a9184';

const FACTIONS = {
  dawn: {
    id: 'dawn', name: 'Dawnhold', crest: '☀️', roof: '#2f63b8', stone: '#d8cfbd',
    blurb: 'Knights, archers and seraphs sworn to the Radiant Crown. Tough lines and strong morale.',
    terrain: 'grass',
    units: ['militia', 'longbow', 'knight', 'lancer', 'seraph'],
    dwell: ['Barracks', 'Archery Range', 'Knight Hall', 'Lancer Stables', 'Sanctum of Wings'],
    special: { name: 'Cathedral of Dawn', desc: '+1 morale for all your armies.' },
    towns: ['Brightmere', 'Aurelfort', 'Solace', 'Highcrown', 'Dawnwatch'],
  },
  grave: {
    id: 'grave', name: 'Gravemoor', crest: '💀', roof: '#4b3a63', stone: '#8d8a93',
    blurb: 'The restless dead of the drowned marshes. Their heroes raise fallen foes as skeletons.',
    terrain: 'dead',
    units: ['skeleton', 'ghoul', 'wraith', 'lich', 'vampire'],
    dwell: ['Charnel Yard', 'Feasting Pit', 'Weeping Spire', 'Lich Library', 'Shadow Spire'],
    special: { name: 'Ossuary', desc: 'Necromancy raises 50% more skeletons.' },
    towns: ['Mournhollow', 'Grimfen', 'Ashgrave', 'Vespertine', 'Coldmire'],
  },
  iron: {
    id: 'iron', name: 'Ironhide Clans', crest: '🪓', roof: '#9a3d22', stone: '#b88b63',
    blurb: 'Orc warbands of the red wastes. Fast, hard-hitting and fond of overwhelming numbers.',
    terrain: 'waste',
    units: ['goblin', 'brute', 'boar', 'shaman', 'roc'],
    dwell: ['Goblin Warren', 'Brute Pit', 'Wolf Kennels', 'Troll Cave', 'Thunder Peak'],
    special: { name: 'War Totem', desc: '+2 attack for all your creatures.' },
    towns: ['Krag Dur', 'Redmaw', 'Thokk', 'Ashenroar', 'Gorrhold'],
  },
};
Object.assign(FACTIONS, {
  sylvan: {
    id: 'sylvan', name: 'Sylvan Elves', crest: '🍃', roof: '#3f6b2a', stone: '#cdbf9a',
    blurb: 'Archers, druids and walking trees of the deep forest. Deadly at range and hard to pin down.',
    terrain: 'grass', units: ['elfarcher', 'elffighter', 'elfshaman', 'elfrider', 'wose'],
    dwell: ['Archery Glade', 'Blade Grove', 'Moonwell', 'Stag Lodge', 'Elder Grove'],
    special: { name: 'Tree of Life', desc: '+1 luck for all your armies.' },
    towns: ['Lothmerel', 'Silverleaf', 'Aelindor', 'Thornwood', 'Glenmyr'],
  },
  dwarf: {
    id: 'dwarf', name: 'Dwarven Holds', crest: '⛏️', roof: '#6b4b2a', stone: '#9e968c',
    blurb: 'Stubborn mountain folk with guns, runes and gryphons. Slow, but nearly impossible to break.',
    terrain: 'snow', units: ['dwguard', 'thunderer', 'dwfighter', 'runesmith', 'gryphonrider'],
    dwell: ['Guard Hall', 'Powder Works', 'Iron Hall', 'Rune Forge', 'Gryphon Eyrie'],
    special: { name: 'Great Forge', desc: '+2 defense for all your creatures.' },
    towns: ['Khazdrum', 'Ironpeak', 'Deepdelve', 'Stonehollow', 'Brokkhal'],
  },
  drake: {
    id: 'drake', name: 'Drakkar Clans', crest: '🐲', roof: '#8a2f1d', stone: '#7d6a5a',
    blurb: 'Fire-breathing drakes and their nimble saurian allies. Fast fliers with hard-hitting champions.',
    terrain: 'dirt', units: ['skirmisher', 'augur', 'clasher', 'drakefighter', 'inferno'],
    dwell: ['Skink Burrows', 'Augur Spire', 'Clasher Ring', 'Drake Roost', 'Inferno Caldera'],
    special: { name: 'Fire Altar', desc: '+1 speed for all your creatures.' },
    towns: ['Morogor', 'Kharnath', 'Emberhold', 'Sssaria', 'Pyrrhos'],
  },
  dune: {
    id: 'dune', name: 'Sunscar Nomads', crest: '🏜️', roof: '#c08a3a', stone: '#e0c89a',
    blurb: 'Desert riders, falconers and naphtha throwers. Rich, mobile and quick to strike.',
    terrain: 'sand', units: ['dsoldier', 'dskirm', 'drider', 'dburner', 'wyvernrider'],
    dwell: ['Soldier Camp', 'Skirmisher Tents', 'Riding Grounds', 'Naphtha Works', 'Wyvern Aerie'],
    special: { name: 'Grand Bazaar', desc: '+750 gold per day.' },
    towns: ['Qasrah', 'Sunwell', 'Al-Mirad', 'Dunehold', 'Zahirun'],
  },
});
const FACTION_IDS = Object.keys(FACTIONS);

// ab: ranged flying undead holy shieldwall doubleRetal charge regen evasion splash lifeDrain noRetal frenzy doubleStrike noRangePenalty web poison
const UNITS = {
  // --- Dawnhold
  militia:  { name: 'Militia', icon: '🛡️', f: 'dawn', tier: 1, hp: 6, atk: 4, def: 5, dmg: [1, 3], spd: 4, init: 10, cost: { gold: 25 }, growth: 18, val: 30, ab: ['shieldwall'] },
  longbow:  { name: 'Longbowman', icon: '🏹', f: 'dawn', tier: 2, hp: 9, atk: 5, def: 3, dmg: [2, 4], spd: 4, init: 11, shots: 10, cost: { gold: 45 }, growth: 12, val: 60, ab: ['ranged'] },
  knight:   { name: 'Sworn Knight', icon: '⚔️', f: 'dawn', tier: 3, hp: 32, atk: 9, def: 11, dmg: [5, 8], spd: 5, init: 10, cost: { gold: 160 }, growth: 6, val: 210, ab: ['doubleRetal'] },
  lancer:   { name: 'Lancer', icon: '🐎', f: 'dawn', tier: 4, hp: 45, atk: 13, def: 9, dmg: [9, 13], spd: 8, init: 13, cost: { gold: 300 }, growth: 4, val: 400, ab: ['charge'] },
  seraph:   { name: 'Seraph', icon: '👼', f: 'dawn', tier: 5, hp: 130, atk: 20, def: 18, dmg: [25, 35], spd: 9, init: 14, cost: { gold: 1600, crystal: 1 }, growth: 1, val: 2000, ab: ['flying', 'holy'] },
  // --- Gravemoor
  skeleton: { name: 'Skeleton', icon: '💀', f: 'grave', tier: 1, hp: 5, atk: 4, def: 4, dmg: [1, 3], spd: 4, init: 10, cost: { gold: 22 }, growth: 20, val: 26, ab: ['undead'] },
  ghoul:    { name: 'Ghoul', icon: '🧟', f: 'grave', tier: 2, hp: 15, atk: 6, def: 4, dmg: [2, 5], spd: 5, init: 9, cost: { gold: 55 }, growth: 11, val: 70, ab: ['undead', 'regen'] },
  wraith:   { name: 'Wraith', icon: '👻', f: 'grave', tier: 3, hp: 26, atk: 9, def: 7, dmg: [4, 7], spd: 7, init: 12, cost: { gold: 170 }, growth: 6, val: 210, ab: ['undead', 'flying', 'evasion'] },
  lich:     { name: 'Lich', icon: '☠️', f: 'grave', tier: 4, hp: 38, atk: 12, def: 10, dmg: [7, 11], spd: 4, init: 10, shots: 8, cost: { gold: 320 }, growth: 3, val: 420, ab: ['undead', 'ranged', 'splash'] },
  vampire:  { name: 'Nightgaunt', icon: '🧛', f: 'grave', tier: 5, hp: 100, atk: 19, def: 16, dmg: [18, 26], spd: 8, init: 13, cost: { gold: 1500, crystal: 1 }, growth: 1, val: 1900, ab: ['undead', 'flying', 'lifeDrain', 'noRetal'] },
  // --- Ironhide
  goblin:   { name: 'Goblin', icon: '👺', f: 'iron', tier: 1, hp: 5, atk: 4, def: 2, dmg: [1, 3], spd: 6, init: 12, cost: { gold: 18 }, growth: 24, val: 22, ab: [] },
  brute:    { name: 'Orc Brute', icon: '👹', f: 'iron', tier: 2, hp: 18, atk: 8, def: 4, dmg: [3, 6], spd: 5, init: 10, cost: { gold: 70 }, growth: 11, val: 80, ab: ['frenzy'] },
  boar:     { name: 'Wolf Rider', icon: '🐺', f: 'iron', tier: 3, hp: 30, atk: 10, def: 6, dmg: [4, 8], spd: 8, init: 14, cost: { gold: 180 }, growth: 6, val: 220, ab: ['doubleStrike'] },
  shaman:   { name: 'Troll Shaman', icon: '🧙', f: 'iron', tier: 4, hp: 32, atk: 10, def: 8, dmg: [6, 10], spd: 4, init: 11, shots: 8, cost: { gold: 280 }, growth: 3, val: 380, ab: ['ranged', 'noRangePenalty'] },
  roc:      { name: 'Storm Roc', icon: '🦅', f: 'iron', tier: 5, hp: 115, atk: 20, def: 14, dmg: [22, 32], spd: 10, init: 15, cost: { gold: 1500, crystal: 1 }, growth: 1, val: 1950, ab: ['flying', 'noRetal'] },
  // --- Upgrades (two per faction unit; base unit id in `up`)
  pikeman:      { name: 'Pikeman', icon: '🛡️', f: 'dawn', tier: 1, up: 'militia', hp: 9, atk: 5, def: 8, dmg: [2, 3], spd: 4, init: 10, cost: { gold: 35 }, val: 44, ab: ['shieldwall', 'doubleRetal'], role: 'Wall of pikes: tougher and strikes back twice.' },
  javelineer:   { name: 'Javelineer', icon: '🛡️', f: 'dawn', tier: 1, up: 'militia', hp: 7, atk: 6, def: 5, dmg: [2, 4], spd: 5, init: 11, shots: 6, cost: { gold: 38 }, val: 46, ab: ['ranged', 'noMeleePenalty'], role: 'Throws javelins: becomes a ranged unit that still fights well up close.' },
  masterbow:    { name: 'Master Bowman', icon: '🏹', f: 'dawn', tier: 2, up: 'longbow', hp: 11, atk: 7, def: 4, dmg: [3, 5], spd: 4, init: 12, shots: 14, cost: { gold: 65 }, val: 86, ab: ['ranged', 'noRangePenalty'], role: 'Elite archer: more arrows, full damage at any range.' },
  duelist:      { name: 'Duelist', icon: '🤺', f: 'dawn', tier: 2, up: 'longbow', hp: 15, atk: 9, def: 6, dmg: [3, 5], spd: 6, init: 14, cost: { gold: 65 }, val: 86, ab: ['evasion', 'noRetal'], role: 'Swaps the bow for a rapier: fast melee that dodges blows and cannot be countered.' },
  royalguard:   { name: 'Royal Guard', icon: '⚔️', f: 'dawn', tier: 3, up: 'knight', hp: 44, atk: 10, def: 15, dmg: [5, 9], spd: 5, init: 10, cost: { gold: 225 }, val: 285, ab: ['doubleRetal', 'shieldwall'], role: 'Unbreakable defender: heavy armour, shrugs off arrows.' },
  shocktrooper: { name: 'Shock Trooper', icon: '⚔️', f: 'dawn', tier: 3, up: 'knight', hp: 42, atk: 14, def: 11, dmg: [8, 12], spd: 4, init: 9, cost: { gold: 225 }, val: 290, ab: ['frenzy'], role: 'Hammer-wielding brute: slow but hits much harder and grows angrier when hurt.' },
  grandknight:  { name: 'Grand Knight', icon: '🐎', f: 'dawn', tier: 4, up: 'lancer', hp: 60, atk: 17, def: 11, dmg: [11, 16], spd: 8, init: 13, cost: { gold: 420 }, val: 555, ab: ['charge'], role: 'Devastating charge: the longer the run-up, the bigger the hit.' },
  paladin:      { name: 'Paladin', icon: '🐎', f: 'dawn', tier: 4, up: 'lancer', hp: 56, atk: 14, def: 14, dmg: [10, 14], spd: 8, init: 13, cost: { gold: 420 }, val: 545, ab: ['charge', 'holy', 'regen'], role: 'Holy knight: smites undead and heals between turns.' },
  sylph:        { name: 'Sylph', icon: '👼', f: 'dawn', tier: 5, up: 'seraph', hp: 150, atk: 22, def: 18, dmg: [24, 34], spd: 9, init: 15, shots: 12, cost: { gold: 2200, crystal: 2 }, val: 2700, ab: ['flying', 'ranged', 'holy', 'noMeleePenalty'], role: 'Hurls radiant bolts from afar; still deadly in melee.' },
  sungryphon:   { name: 'Sun Gryphon', icon: '🦅', f: 'dawn', tier: 5, up: 'seraph', hp: 175, atk: 25, def: 19, dmg: [30, 40], spd: 11, init: 15, cost: { gold: 2200, crystal: 2 }, val: 2750, ab: ['flying', 'charge', 'holy'], role: 'Diving beast of light: fastest flier with a charging strike.' },
  revenant:     { name: 'Revenant', icon: '💀', f: 'grave', tier: 1, up: 'skeleton', hp: 8, atk: 6, def: 6, dmg: [2, 4], spd: 4, init: 10, cost: { gold: 32 }, val: 38, ab: ['undead', 'doubleRetal'], role: 'Armoured skeleton warrior that strikes back twice.' },
  skelarcher:   { name: 'Skeleton Archer', icon: '💀', f: 'grave', tier: 1, up: 'skeleton', hp: 6, atk: 5, def: 4, dmg: [2, 3], spd: 4, init: 11, shots: 8, cost: { gold: 32 }, val: 38, ab: ['undead', 'ranged'], role: 'Bone archer: turns the horde into a ranged volley.' },
  necrophage:   { name: 'Necrophage', icon: '🧟', f: 'grave', tier: 2, up: 'ghoul', hp: 21, atk: 7, def: 5, dmg: [3, 6], spd: 5, init: 9, cost: { gold: 78 }, val: 96, ab: ['undead', 'regen', 'lifeDrain'], role: 'Feeds on the fallen: heals itself as it fights.' },
  ghast:        { name: 'Ghast', icon: '🧟', f: 'grave', tier: 2, up: 'ghoul', hp: 18, atk: 9, def: 5, dmg: [4, 6], spd: 6, init: 10, cost: { gold: 78 }, val: 96, ab: ['undead', 'poison'], role: 'Plague carrier: poisons whatever it bites.' },
  spectre:      { name: 'Spectre', icon: '👻', f: 'grave', tier: 3, up: 'wraith', hp: 32, atk: 11, def: 8, dmg: [5, 9], spd: 8, init: 13, cost: { gold: 235 }, val: 290, ab: ['undead', 'flying', 'evasion', 'lifeDrain'], role: 'Soul-draining ghost that is very hard to hit.' },
  boneknight:   { name: 'Bone Knight', icon: '💀', f: 'grave', tier: 3, up: 'wraith', hp: 40, atk: 12, def: 10, dmg: [6, 10], spd: 8, init: 12, cost: { gold: 235 }, val: 295, ab: ['undead', 'charge'], role: 'Skeletal cavalry: trades flight for a crushing charge.' },
  ancientlich:  { name: 'Ancient Lich', icon: '☠️', f: 'grave', tier: 4, up: 'lich', hp: 48, atk: 14, def: 12, dmg: [9, 13], spd: 4, init: 10, shots: 10, cost: { gold: 450 }, val: 565, ab: ['undead', 'ranged', 'splash'], role: 'Master of death magic: bigger blasts that hit whole groups.' },
  darksorcerer: { name: 'Dark Sorcerer', icon: '🧙', f: 'grave', tier: 4, up: 'lich', hp: 50, atk: 13, def: 11, dmg: [9, 12], spd: 5, init: 11, shots: 8, cost: { gold: 450 }, val: 550, ab: ['ranged', 'noMeleePenalty', 'poison'], role: 'Living necromancer: poisoning curses, no weakness in melee.' },
  bonedragon:   { name: 'Bone Dragon', icon: '🐉', f: 'grave', tier: 5, up: 'vampire', hp: 160, atk: 22, def: 20, dmg: [26, 36], spd: 9, init: 13, cost: { gold: 2100, crystal: 2 }, val: 2650, ab: ['undead', 'flying', 'splash'], role: 'Colossal flying skeleton whose bite crushes several foes.' },
  harbinger:    { name: 'Harbinger', icon: '🐦‍⬛', f: 'grave', tier: 5, up: 'vampire', hp: 115, atk: 23, def: 16, dmg: [22, 30], spd: 11, init: 15, cost: { gold: 2100, crystal: 2 }, val: 2550, ab: ['undead', 'flying', 'lifeDrain', 'noRetal'], role: 'Swift omen of death: drains life and cannot be countered.' },
  impaler:      { name: 'Goblin Impaler', icon: '👺', f: 'iron', tier: 1, up: 'goblin', hp: 7, atk: 6, def: 3, dmg: [2, 4], spd: 6, init: 12, cost: { gold: 26 }, val: 32, ab: ['charge'], role: 'Long spears: hits harder after running in.' },
  pillager:     { name: 'Goblin Pillager', icon: '🔥', f: 'iron', tier: 1, up: 'goblin', hp: 9, atk: 5, def: 3, dmg: [2, 3], spd: 8, init: 13, shots: 5, cost: { gold: 28 }, val: 34, ab: ['ranged', 'noMeleePenalty'], role: 'Wolf-mounted firebrands: fast raiders that throw torches.' },
  orcwarrior:   { name: 'Orc Warrior', icon: '👹', f: 'iron', tier: 2, up: 'brute', hp: 25, atk: 10, def: 5, dmg: [4, 7], spd: 5, init: 10, cost: { gold: 100 }, val: 116, ab: ['frenzy'], role: 'Greatsword veteran: more health and harder hits.' },
  orcarcher:    { name: 'Orc Archer', icon: '🏹', f: 'iron', tier: 2, up: 'brute', hp: 20, atk: 8, def: 4, dmg: [3, 6], spd: 5, init: 11, shots: 8, cost: { gold: 100 }, val: 110, ab: ['ranged'], role: 'Trades the axe for a bow: the clans finally get archers.' },
  gobknight:    { name: 'Goblin Knight', icon: '🐺', f: 'iron', tier: 3, up: 'boar', hp: 42, atk: 12, def: 9, dmg: [5, 9], spd: 9, init: 14, cost: { gold: 255 }, val: 300, ab: ['doubleStrike', 'charge'], role: 'Armoured wolf rider: charges in and strikes twice.' },
  direwolver:   { name: 'Direwolver', icon: '🐺', f: 'iron', tier: 3, up: 'boar', hp: 36, atk: 13, def: 7, dmg: [5, 10], spd: 9, init: 15, cost: { gold: 255 }, val: 300, ab: ['doubleStrike', 'lifeDrain'], role: 'Savage pack leader: double bites that heal the rider.' },
  lobber:       { name: 'Troll Lobber', icon: '🪨', f: 'iron', tier: 4, up: 'shaman', hp: 46, atk: 13, def: 9, dmg: [8, 12], spd: 4, init: 10, shots: 8, cost: { gold: 400 }, val: 520, ab: ['ranged', 'splash', 'regen'], role: 'Hurls boulders that smash whole groups; regenerates.' },
  trollwarrior: { name: 'Troll Warrior', icon: '🧌', f: 'iron', tier: 4, up: 'shaman', hp: 62, atk: 15, def: 10, dmg: [10, 14], spd: 5, init: 10, cost: { gold: 400 }, val: 530, ab: ['regen', 'frenzy'], role: 'Drops the magic for a club: huge melee bruiser that regenerates.' },
  wyvern:       { name: 'Wyvern', icon: '🐉', f: 'iron', tier: 5, up: 'roc', hp: 140, atk: 23, def: 16, dmg: [25, 34], spd: 11, init: 15, cost: { gold: 2100, crystal: 2 }, val: 2650, ab: ['flying', 'poison', 'noRetal'], role: 'Venomous flier: poisons its prey and cannot be countered.' },
  greattroll:   { name: 'Great Troll', icon: '🧌', f: 'iron', tier: 5, up: 'roc', hp: 195, atk: 22, def: 18, dmg: [28, 36], spd: 6, init: 11, cost: { gold: 2100, crystal: 2 }, val: 2650, ab: ['regen', 'doubleRetal', 'frenzy'], role: 'Mountain of muscle: slow, but nearly impossible to bring down.' },
  // --- Sylvan Elves
  elfarcher:   { name: 'Wood Archer', icon: '🏹', f: 'sylvan', tier: 1, hp: 8, atk: 5, def: 3, dmg: [2, 4], spd: 5, init: 12, shots: 10, cost: { gold: 40 }, growth: 14, val: 55, ab: ['ranged'] },
  marksman:    { name: 'Marksman', icon: '🏹', f: 'sylvan', tier: 1, up: 'elfarcher', hp: 9, atk: 7, def: 3, dmg: [3, 5], spd: 5, init: 13, shots: 14, cost: { gold: 55 }, val: 75, ab: ['ranged', 'noRangePenalty'], role: 'Sharpshooter: full damage at any range and more arrows.' },
  elfranger:   { name: 'Ranger', icon: '🏹', f: 'sylvan', tier: 1, up: 'elfarcher', hp: 11, atk: 6, def: 5, dmg: [2, 5], spd: 6, init: 13, shots: 8, cost: { gold: 55 }, val: 75, ab: ['ranged', 'evasion'], role: 'Forest skirmisher: tougher and slips away from blows.' },
  elffighter:  { name: 'Elvish Fighter', icon: '🗡️', f: 'sylvan', tier: 2, hp: 16, atk: 7, def: 6, dmg: [3, 5], spd: 6, init: 12, cost: { gold: 75 }, growth: 10, val: 90, ab: ['evasion'] },
  elfhero:     { name: 'Elvish Hero', icon: '🗡️', f: 'sylvan', tier: 2, up: 'elffighter', hp: 22, atk: 10, def: 7, dmg: [4, 7], spd: 6, init: 13, cost: { gold: 105 }, val: 125, ab: ['evasion', 'doubleStrike'], role: 'Blade dancer: strikes twice and dodges.' },
  elfcaptain:  { name: 'Elvish Captain', icon: '🗡️', f: 'sylvan', tier: 2, up: 'elffighter', hp: 24, atk: 8, def: 9, dmg: [4, 6], spd: 6, init: 12, shots: 5, cost: { gold: 105 }, val: 122, ab: ['evasion', 'doubleRetal'], role: 'Steady officer: holds the line and strikes back twice.' },
  elfshaman:   { name: 'Elvish Shaman', icon: '🌿', f: 'sylvan', tier: 3, hp: 24, atk: 7, def: 6, dmg: [3, 6], spd: 5, init: 11, shots: 8, cost: { gold: 170 }, growth: 6, val: 200, ab: ['ranged', 'web', 'healer'] },
  druid:       { name: 'Druid', icon: '🌿', f: 'sylvan', tier: 3, up: 'elfshaman', hp: 30, atk: 8, def: 8, dmg: [4, 7], spd: 5, init: 11, shots: 10, cost: { gold: 240 }, val: 270, ab: ['ranged', 'healer', 'regen'], role: 'Healer: mends nearby allies every turn.' },
  sorceress:   { name: 'Sorceress', icon: '✨', f: 'sylvan', tier: 3, up: 'elfshaman', hp: 28, atk: 11, def: 6, dmg: [6, 9], spd: 5, init: 12, shots: 10, cost: { gold: 240 }, val: 280, ab: ['ranged', 'splash'], role: 'Battle mage: arcane bolts that hit groups.' },
  elfrider:    { name: 'Elvish Rider', icon: '🦌', f: 'sylvan', tier: 4, hp: 40, atk: 12, def: 8, dmg: [7, 11], spd: 9, init: 15, cost: { gold: 290 }, growth: 4, val: 380, ab: ['charge'] },
  outrider:    { name: 'Outrider', icon: '🦌', f: 'sylvan', tier: 4, up: 'elfrider', hp: 50, atk: 15, def: 9, dmg: [9, 13], spd: 10, init: 16, cost: { gold: 400 }, val: 520, ab: ['charge', 'evasion'], role: 'Lightning cavalry: fastest rider in the realm.' },
  avenger:     { name: 'Avenger', icon: '🏹', f: 'sylvan', tier: 4, up: 'elfrider', hp: 48, atk: 14, def: 10, dmg: [8, 12], spd: 7, init: 14, shots: 8, cost: { gold: 400 }, val: 520, ab: ['ranged', 'noMeleePenalty', 'evasion'], role: 'Dismounted master of bow and blade.' },
  wose:        { name: 'Elder Wose', icon: '🌳', f: 'sylvan', tier: 5, hp: 170, atk: 20, def: 22, dmg: [24, 32], spd: 5, init: 9, cost: { gold: 1500, crystal: 1 }, growth: 1, val: 1950, ab: ['regen', 'doubleRetal'] },
  ancientwose: { name: 'Ancient Wose', icon: '🌳', f: 'sylvan', tier: 5, up: 'wose', hp: 230, atk: 24, def: 25, dmg: [30, 40], spd: 5, init: 9, cost: { gold: 2100, crystal: 2 }, val: 2650, ab: ['regen', 'doubleRetal', 'shieldwall'], role: 'Living fortress of bark and stone.' },
  woseshaman:  { name: 'Wose Shaman', icon: '🌳', f: 'sylvan', tier: 5, up: 'wose', hp: 170, atk: 22, def: 20, dmg: [26, 34], spd: 5, init: 10, shots: 10, cost: { gold: 2100, crystal: 2 }, val: 2600, ab: ['ranged', 'regen', 'web'], role: 'Hurls entangling roots that slow the enemy.' },
  // --- Dwarven Holds
  dwguard:     { name: 'Guardsman', icon: '🛡️', f: 'dwarf', tier: 1, hp: 10, atk: 4, def: 8, dmg: [2, 3], spd: 3, init: 9, cost: { gold: 35 }, growth: 14, val: 45, ab: ['shieldwall'] },
  stalwart:    { name: 'Stalwart', icon: '🛡️', f: 'dwarf', tier: 1, up: 'dwguard', hp: 14, atk: 5, def: 11, dmg: [2, 4], spd: 3, init: 9, cost: { gold: 50 }, val: 62, ab: ['shieldwall', 'doubleRetal'], role: 'Shield wall: barely budges.' },
  sentinel:    { name: 'Sentinel', icon: '🪓', f: 'dwarf', tier: 1, up: 'dwguard', hp: 13, atk: 6, def: 10, dmg: [2, 4], spd: 3, init: 10, shots: 6, cost: { gold: 50 }, val: 62, ab: ['shieldwall', 'ranged', 'noMeleePenalty'], role: 'Throws axes from behind a big shield.' },
  thunderer:   { name: 'Thunderer', icon: '🔫', f: 'dwarf', tier: 2, hp: 18, atk: 8, def: 6, dmg: [6, 10], spd: 4, init: 8, shots: 4, cost: { gold: 90 }, growth: 9, val: 110, ab: ['ranged', 'noRangePenalty'] },
  thunderguard:{ name: 'Thunderguard', icon: '🔫', f: 'dwarf', tier: 2, up: 'thunderer', hp: 24, atk: 10, def: 7, dmg: [9, 14], spd: 4, init: 8, shots: 5, cost: { gold: 125 }, val: 150, ab: ['ranged', 'noRangePenalty'], role: 'Bigger guns: brutal single shots.' },
  dragonguard: { name: 'Dragonguard', icon: '🔫', f: 'dwarf', tier: 2, up: 'thunderer', hp: 28, atk: 10, def: 9, dmg: [7, 11], spd: 4, init: 9, shots: 6, cost: { gold: 125 }, val: 150, ab: ['ranged', 'noRangePenalty', 'noMeleePenalty'], role: 'Bayonet and blunderbuss: just as nasty up close.' },
  dwfighter:   { name: 'Dwarvish Fighter', icon: '🪓', f: 'dwarf', tier: 3, hp: 34, atk: 10, def: 10, dmg: [6, 9], spd: 4, init: 9, cost: { gold: 180 }, growth: 6, val: 230, ab: ['doubleRetal'] },
  steelclad:   { name: 'Steelclad', icon: '🪓', f: 'dwarf', tier: 3, up: 'dwfighter', hp: 46, atk: 12, def: 14, dmg: [7, 11], spd: 4, init: 9, cost: { gold: 250 }, val: 320, ab: ['doubleRetal', 'shieldwall'], role: 'Walking anvil in full plate.' },
  berserker:   { name: 'Berserker', icon: '🪓', f: 'dwarf', tier: 3, up: 'dwfighter', hp: 40, atk: 15, def: 8, dmg: [8, 12], spd: 5, init: 11, cost: { gold: 250 }, val: 320, ab: ['frenzy', 'noRetal'], role: 'Frothing rage: cannot be countered and grows stronger when hurt.' },
  runesmith:   { name: 'Runesmith', icon: '🔨', f: 'dwarf', tier: 4, hp: 48, atk: 13, def: 12, dmg: [8, 12], spd: 4, init: 9, cost: { gold: 320 }, growth: 3, val: 430, ab: ['shieldwall', 'holy'] },
  runemaster:  { name: 'Runemaster', icon: '🔨', f: 'dwarf', tier: 4, up: 'runesmith', hp: 60, atk: 16, def: 15, dmg: [10, 14], spd: 4, init: 9, cost: { gold: 450 }, val: 580, ab: ['shieldwall', 'holy', 'doubleRetal'], role: 'Rune-hammer champion of the forge.' },
  arcanister:  { name: 'Arcanister', icon: '🔨', f: 'dwarf', tier: 4, up: 'runesmith', hp: 55, atk: 15, def: 13, dmg: [9, 13], spd: 4, init: 10, shots: 8, cost: { gold: 450 }, val: 570, ab: ['ranged', 'noMeleePenalty', 'splash'], role: 'Hurls rune-fire that bursts across groups.' },
  gryphonrider:{ name: 'Gryphon Rider', icon: '🦅', f: 'dwarf', tier: 5, hp: 120, atk: 20, def: 16, dmg: [22, 30], spd: 10, init: 14, cost: { gold: 1500, crystal: 1 }, growth: 1, val: 1900, ab: ['flying'] },
  gryphonmaster:{ name: 'Gryphon Master', icon: '🦅', f: 'dwarf', tier: 5, up: 'gryphonrider', hp: 150, atk: 24, def: 18, dmg: [26, 36], spd: 11, init: 15, cost: { gold: 2100, crystal: 2 }, val: 2600, ab: ['flying', 'charge'], role: 'Diving strike from the clouds.' },
  dwlord:      { name: 'Dwarvish Thane', icon: '👑', f: 'dwarf', tier: 5, up: 'gryphonrider', hp: 210, atk: 24, def: 22, dmg: [28, 36], spd: 5, init: 10, cost: { gold: 2100, crystal: 2 }, val: 2650, ab: ['doubleRetal', 'shieldwall', 'frenzy'], role: 'Grounded lord of the hold: unbreakable.' },
  // --- Drakkar Clans
  skirmisher:  { name: 'Saurian Skirmisher', icon: '🦎', f: 'drake', tier: 1, hp: 8, atk: 5, def: 3, dmg: [2, 4], spd: 7, init: 14, cost: { gold: 30 }, growth: 16, val: 38, ab: ['evasion'] },
  ambusher:    { name: 'Saurian Ambusher', icon: '🦎', f: 'drake', tier: 1, up: 'skirmisher', hp: 11, atk: 7, def: 4, dmg: [3, 5], spd: 7, init: 15, cost: { gold: 42 }, val: 52, ab: ['evasion', 'noRetal'], role: 'Strikes from cover: cannot be countered.' },
  spearthrower:{ name: 'Spearthrower', icon: '🦎', f: 'drake', tier: 1, up: 'skirmisher', hp: 10, atk: 6, def: 3, dmg: [2, 5], spd: 7, init: 14, shots: 6, cost: { gold: 42 }, val: 52, ab: ['ranged', 'evasion'], role: 'Throws spears from a distance.' },
  augur:       { name: 'Saurian Augur', icon: '🔮', f: 'drake', tier: 2, hp: 14, atk: 6, def: 4, dmg: [3, 6], spd: 5, init: 11, shots: 8, cost: { gold: 80 }, growth: 9, val: 95, ab: ['ranged', 'healer'] },
  soothsayer:  { name: 'Soothsayer', icon: '🔮', f: 'drake', tier: 2, up: 'augur', hp: 18, atk: 7, def: 5, dmg: [3, 6], spd: 5, init: 11, shots: 8, cost: { gold: 115 }, val: 130, ab: ['ranged', 'healer', 'regen'], role: 'Healer of the clans.' },
  oracle:      { name: 'Oracle', icon: '🔮', f: 'drake', tier: 2, up: 'augur', hp: 17, atk: 9, def: 4, dmg: [5, 8], spd: 5, init: 12, shots: 10, cost: { gold: 115 }, val: 135, ab: ['ranged', 'noRangePenalty'], role: 'Cold-magic blaster with long reach.' },
  clasher:     { name: 'Drake Clasher', icon: '🐲', f: 'drake', tier: 3, hp: 40, atk: 11, def: 11, dmg: [6, 10], spd: 5, init: 9, cost: { gold: 200 }, growth: 5, val: 250, ab: ['doubleRetal'] },
  enforcer:    { name: 'Drake Enforcer', icon: '🐲', f: 'drake', tier: 3, up: 'clasher', hp: 52, atk: 14, def: 13, dmg: [8, 12], spd: 5, init: 9, cost: { gold: 280 }, val: 350, ab: ['doubleRetal', 'frenzy'], role: 'Heavy blade that grows angrier when wounded.' },
  arbiter:     { name: 'Drake Arbiter', icon: '🐲', f: 'drake', tier: 3, up: 'clasher', hp: 50, atk: 13, def: 15, dmg: [7, 11], spd: 5, init: 9, cost: { gold: 280 }, val: 345, ab: ['doubleRetal', 'shieldwall'], role: 'Halberd wall: arrows bounce off its scales.' },
  drakefighter:{ name: 'Drake Fighter', icon: '🐉', f: 'drake', tier: 4, hp: 50, atk: 14, def: 9, dmg: [9, 13], spd: 8, init: 13, cost: { gold: 330 }, growth: 3, val: 440, ab: ['flying'] },
  drakewarrior:{ name: 'Drake Warrior', icon: '🐉', f: 'drake', tier: 4, up: 'drakefighter', hp: 62, atk: 17, def: 10, dmg: [11, 15], spd: 8, init: 13, cost: { gold: 460 }, val: 590, ab: ['flying', 'charge'], role: 'Swooping charge with a great blade.' },
  burner:      { name: 'Drake Burner', icon: '🔥', f: 'drake', tier: 4, up: 'drakefighter', hp: 58, atk: 15, def: 9, dmg: [10, 14], spd: 8, init: 12, shots: 6, cost: { gold: 460 }, val: 585, ab: ['flying', 'ranged', 'noMeleePenalty'], role: 'Breathes fire from the sky.' },
  inferno:     { name: 'Inferno Drake', icon: '🔥', f: 'drake', tier: 5, hp: 150, atk: 22, def: 16, dmg: [26, 34], spd: 9, init: 12, shots: 6, cost: { gold: 1600, crystal: 1 }, growth: 1, val: 2000, ab: ['flying', 'ranged', 'noMeleePenalty', 'splash'] },
  armageddon:  { name: 'Armageddon Drake', icon: '🔥', f: 'drake', tier: 5, up: 'inferno', hp: 190, atk: 26, def: 18, dmg: [32, 42], spd: 9, init: 12, shots: 6, cost: { gold: 2200, crystal: 2 }, val: 2750, ab: ['flying', 'ranged', 'noMeleePenalty', 'splash'], role: 'The end of all things, on wings.' },
  hurricane:   { name: 'Hurricane Drake', icon: '🌪️', f: 'drake', tier: 5, up: 'inferno', hp: 170, atk: 25, def: 18, dmg: [28, 36], spd: 12, init: 16, cost: { gold: 2200, crystal: 2 }, val: 2700, ab: ['flying', 'noRetal', 'doubleStrike'], role: 'Storm-winged striker: hits twice, never countered.' },
  // --- Sunscar Nomads
  dsoldier:    { name: 'Dune Soldier', icon: '⚔️', f: 'dune', tier: 1, hp: 9, atk: 5, def: 5, dmg: [2, 4], spd: 5, init: 11, cost: { gold: 30 }, growth: 16, val: 38, ab: [] },
  spearguard:  { name: 'Spearguard', icon: '🔱', f: 'dune', tier: 1, up: 'dsoldier', hp: 12, atk: 6, def: 8, dmg: [2, 4], spd: 5, init: 11, cost: { gold: 42 }, val: 50, ab: ['doubleRetal', 'shieldwall'], role: 'Long spear and shield: holds the oasis.' },
  dswordsman:  { name: 'Dune Swordsman', icon: '⚔️', f: 'dune', tier: 1, up: 'dsoldier', hp: 12, atk: 8, def: 6, dmg: [3, 5], spd: 6, init: 12, cost: { gold: 42 }, val: 52, ab: ['frenzy'], role: 'Scimitar fighter who heats up as the fight goes on.' },
  dskirm:      { name: 'Dune Skirmisher', icon: '🗡️', f: 'dune', tier: 2, hp: 14, atk: 7, def: 4, dmg: [3, 5], spd: 7, init: 14, cost: { gold: 70 }, growth: 10, val: 85, ab: ['evasion'] },
  strider:     { name: 'Strider', icon: '🗡️', f: 'dune', tier: 2, up: 'dskirm', hp: 18, atk: 9, def: 5, dmg: [4, 6], spd: 8, init: 15, cost: { gold: 100 }, val: 115, ab: ['evasion', 'noRetal'], role: 'Hit-and-run blade: cannot be countered.' },
  falconer:    { name: 'Falconer', icon: '🦅', f: 'dune', tier: 2, up: 'dskirm', hp: 16, atk: 8, def: 4, dmg: [3, 6], spd: 7, init: 14, shots: 10, cost: { gold: 100 }, val: 115, ab: ['ranged', 'noRangePenalty'], role: 'Sends a hunting falcon anywhere on the field.' },
  drider:      { name: 'Dune Rider', icon: '🐎', f: 'dune', tier: 3, hp: 36, atk: 11, def: 7, dmg: [5, 9], spd: 9, init: 14, cost: { gold: 200 }, growth: 6, val: 240, ab: ['charge'] },
  cataphract:  { name: 'Cataphract', icon: '🐎', f: 'dune', tier: 3, up: 'drider', hp: 52, atk: 14, def: 12, dmg: [7, 11], spd: 8, init: 13, cost: { gold: 285 }, val: 335, ab: ['charge', 'shieldwall'], role: 'Armoured horse and rider: a moving wall.' },
  horsearcher: { name: 'Horse Archer', icon: '🏹', f: 'dune', tier: 3, up: 'drider', hp: 40, atk: 12, def: 7, dmg: [5, 9], spd: 9, init: 15, shots: 10, cost: { gold: 285 }, val: 330, ab: ['ranged', 'noMeleePenalty'], role: 'Shoots from the saddle at full gallop.' },
  dburner:     { name: 'Dune Burner', icon: '🧪', f: 'dune', tier: 4, hp: 40, atk: 13, def: 8, dmg: [8, 12], spd: 5, init: 10, shots: 6, cost: { gold: 320 }, growth: 3, val: 420, ab: ['ranged', 'splash'] },
  scorcher:    { name: 'Scorcher', icon: '🧪', f: 'dune', tier: 4, up: 'dburner', hp: 48, atk: 16, def: 9, dmg: [10, 15], spd: 5, init: 11, shots: 8, cost: { gold: 450 }, val: 560, ab: ['ranged', 'splash'], role: 'Bigger naphtha pots, bigger blasts.' },
  firetrooper: { name: 'Firetrooper', icon: '🔥', f: 'dune', tier: 4, up: 'dburner', hp: 55, atk: 15, def: 11, dmg: [10, 14], spd: 5, init: 10, cost: { gold: 450 }, val: 560, ab: ['splash', 'frenzy'], role: 'Flamethrower: scorches everything next to its target.' },
  wyvernrider: { name: 'Wyvern Rider', icon: '🐉', f: 'dune', tier: 5, hp: 130, atk: 21, def: 16, dmg: [24, 32], spd: 10, init: 14, cost: { gold: 1500, crystal: 1 }, growth: 1, val: 1950, ab: ['flying', 'charge'] },
  sunderer:    { name: 'Sunderer', icon: '🐎', f: 'dune', tier: 5, up: 'wyvernrider', hp: 200, atk: 25, def: 20, dmg: [30, 38], spd: 8, init: 13, cost: { gold: 2100, crystal: 2 }, val: 2650, ab: ['charge', 'doubleStrike'], role: 'Champion lancer of the sands: two crushing blows.' },
  skyhunter:   { name: 'Sky Hunter', icon: '🦅', f: 'dune', tier: 5, up: 'wyvernrider', hp: 150, atk: 24, def: 16, dmg: [26, 34], spd: 11, init: 15, shots: 8, cost: { gold: 2100, crystal: 2 }, val: 2650, ab: ['flying', 'ranged', 'noMeleePenalty'], role: 'Eagle-borne archer: rains death from above.' },
  // --- Neutral wilds
  bandit:   { name: 'Brigand', icon: '🥷', f: 'neutral', tier: 1, hp: 7, atk: 5, def: 3, dmg: [2, 3], spd: 5, init: 11, val: 35, ab: [] },
  bat:      { name: 'Carrion Raven', icon: '🐦‍⬛', f: 'neutral', tier: 1, hp: 6, atk: 4, def: 2, dmg: [1, 3], spd: 8, init: 14, val: 32, ab: ['flying', 'lifeDrain'] },
  wolf:     { name: 'Dire Wolf', icon: '🐺', f: 'neutral', tier: 2, hp: 14, atk: 7, def: 4, dmg: [2, 4], spd: 7, init: 13, val: 85, ab: ['doubleStrike'] },
  spider:   { name: 'Cave Spider', icon: '🕷️', f: 'neutral', tier: 2, hp: 16, atk: 6, def: 6, dmg: [3, 5], spd: 5, init: 10, val: 80, ab: ['web'] },
  scorpion: { name: 'Giant Scorpion', icon: '🦂', f: 'neutral', tier: 3, hp: 28, atk: 9, def: 9, dmg: [4, 8], spd: 5, init: 10, val: 200, ab: ['poison'] },
  bear:     { name: 'Cave Bear', icon: '🐻', f: 'neutral', tier: 3, hp: 40, atk: 10, def: 8, dmg: [5, 9], spd: 6, init: 11, val: 260, ab: [] },
  treant:   { name: 'Mountain Yeti', icon: '🦍', f: 'neutral', tier: 4, hp: 70, atk: 11, def: 14, dmg: [8, 12], spd: 3, init: 8, val: 460, ab: ['regen', 'doubleRetal'] },
  dragon:   { name: 'Fire Dragon', icon: '🐉', f: 'neutral', tier: 5, hp: 180, atk: 22, def: 20, dmg: [30, 42], spd: 9, init: 14, val: 2700, ab: ['flying', 'splash'] },
};
const PLURALS = { militia: 'Militia', longbow: 'Longbowmen', seraph: 'Seraphim', lich: 'Liches', wolf: 'Dire Wolves', pikeman: 'Pikemen', masterbow: 'Master Bowmen', ancientlich: 'Ancient Liches', direwolver: 'Direwolvers', sylph: 'Sylphs', woseshaman: 'Wose Shamans', sorceress: 'Sorceresses', elfhero: 'Elvish Heroes', dwlord: 'Dwarvish Thanes', treant: 'Mountain Yetis' };
for (const k in UNITS) { const U0 = UNITS[k]; if (U0.up && !U0.growth) U0.growth = 0; UNITS[k].id = k; UNITS[k].pl = PLURALS[k] || UNITS[k].name + 's'; }
function plural(id) { return UNITS[id].pl; }
const NEUTRAL_BY_TIER = { 1: ['bandit', 'bat'], 2: ['wolf', 'spider'], 3: ['scorpion', 'bear'], 4: ['treant'], 5: ['dragon'] };

const ABILITY_TEXT = {
  ranged: 'Ranged attack. Half damage in melee.',
  flying: 'Flies over obstacles and creatures.',
  undead: 'Undead: unaffected by morale.',
  holy: '+50% damage against undead.',
  shieldwall: 'Takes half damage from ranged attacks.',
  doubleRetal: 'Retaliates twice per round.',
  charge: '+6% damage for every tile moved before attacking.',
  regen: 'Heals the top creature fully at the start of its turn.',
  evasion: '25% chance to dodge melee attacks.',
  splash: 'Attack also hits enemies next to the target.',
  lifeDrain: 'Heals itself for half the damage it deals. Can raise its own dead.',
  noRetal: 'Enemies cannot retaliate against it.',
  frenzy: 'Gains +3 attack each time it is hurt (up to +9).',
  doubleStrike: 'Strikes twice.',
  noRangePenalty: 'No damage penalty at long range.',
  noMeleePenalty: 'No damage penalty when fighting in melee.',
  healer: 'Heals adjacent allied living stacks at the start of its turn.',
  web: 'Webs its target: -2 speed for 2 rounds.',
  poison: 'Poisons its target for 2 rounds.',
};

// Town buildings. Effects handled in game logic.
const BUILDINGS = {
  hall1: { name: 'Village Hall', icon: '🏛️', desc: '+500 gold per day.', cost: {}, req: [] },
  hall2: { name: 'Town Hall', icon: '🏛️', desc: 'Raises income to 1,000 gold per day.', cost: { gold: 2000, wood: 5, ore: 5 }, req: ['hall1'] },
  hall3: { name: 'Capitol', icon: '👑', desc: 'Raises income to 2,000 gold per day.', cost: { gold: 5000, wood: 10, ore: 10, crystal: 5 }, req: ['hall2', 'fort2'] },
  fort1: { name: 'Fort', icon: '🏰', desc: 'Walls and a garrison.', cost: {}, req: [] },
  fort2: { name: 'Citadel', icon: '🏰', desc: '+50% creature growth. Defenders get +3 defense.', cost: { gold: 2500, wood: 5, ore: 15 }, req: ['fort1'] },
  fort3: { name: 'Castle', icon: '🏯', desc: '+100% creature growth. Defenders get +6 defense.', cost: { gold: 5000, wood: 10, ore: 20, crystal: 5 }, req: ['fort2', 'hall2'] },
  tavern: { name: 'Tavern', icon: '🍺', desc: 'Hire new heroes.', cost: { gold: 500, wood: 5 }, req: [] },
  market: { name: 'Marketplace', icon: '⚖️', desc: 'Trade resources.', cost: { gold: 1000, wood: 5 }, req: [] },
  silo: { name: 'Resource Silo', icon: '🧺', desc: '+1 wood, +1 ore and +1 crystal per day.', cost: { gold: 1500, ore: 5 }, req: ['market'] },
  d1: { tier: 1, cost: {}, req: [] },
  d2: { tier: 2, cost: { gold: 800, wood: 5 }, req: [] },
  d3: { tier: 3, cost: { gold: 2000, ore: 10 }, req: ['hall2'] },
  d4: { tier: 4, cost: { gold: 4000, wood: 10, crystal: 5 }, req: ['d3', 'fort2'] },
  d5: { tier: 5, cost: { gold: 8000, ore: 10, crystal: 10 }, req: ['d4', 'hall3'] },
  special: { name: '', icon: '✨', desc: '', cost: { gold: 2500, crystal: 5 }, req: ['hall2'] },
  mage1: { name: 'Mage Guild', icon: '🔮', desc: 'Stocks two basic spells. Visiting heroes learn every spell stocked here for free.', cost: { gold: 2000, wood: 5, ore: 5, crystal: 2 }, req: [] },
  mage2: { name: 'Mage Guild II', icon: '🔮', desc: 'Stocks two more spells, up to advanced magic.', cost: { gold: 3000, wood: 5, ore: 5, crystal: 5 }, req: ['mage1', 'hall2'] },
  mage3: { name: 'Mage Guild III', icon: '🔮', desc: 'Stocks two of the mightiest spells.', cost: { gold: 5000, wood: 10, ore: 10, crystal: 10 }, req: ['mage2', 'hall3'] },
  forge: { name: 'War Forge', icon: '⚒️', desc: '+1 attack for all your creatures, in every battle.', cost: { gold: 3000, ore: 10 }, req: ['fort2'] },
  academy: { name: 'War Academy', icon: '🎓', desc: 'Heroes hired in your towns start at level 3. Visiting heroes gain 1,000 experience once a week.', cost: { gold: 3000, wood: 10 }, req: ['tavern', 'hall2'] },
  temple: { name: 'Temple', icon: '🕯️', desc: 'Visiting heroes regain all mana and gain +1 morale for their next battle (once a day).', cost: { gold: 1500, wood: 5, crystal: 2 }, req: [] },
  treasury: { name: 'Treasury', icon: '💰', desc: '+500 gold per day.', cost: { gold: 4000, ore: 5 }, req: ['hall2'] },
  tradeguild: { name: 'Trade Guild', icon: '🐪', desc: 'Much better prices at all your marketplaces.', cost: { gold: 2000, wood: 5 }, req: ['market'] },
  lookout: { name: 'Lookout Tower', icon: '🗼', desc: 'Reveals a wide area around the town. Defenders get +2 defense.', cost: { gold: 1200, wood: 5, ore: 5 }, req: [] },
  waygate: { name: 'Waygate', icon: '🌀', desc: 'A ring of standing stones bound by old magic. Troops sent between two towns that both have a Waygate arrive instantly.', cost: { gold: 7500, ore: 10, crystal: 10 }, req: ['fort2', 'mage1'] },
  muster: { name: 'Mustering Hall', icon: '📯', desc: '+40% weekly growth for tier 1–3 creatures here.', cost: { gold: 3500, wood: 10, ore: 10 }, req: ['fort2'] },
  wonder: { name: 'Grand Monument', icon: '🗿', desc: 'A wonder of the age: +2,000 gold per day and +1 speed for all your creatures.', cost: { gold: 20000, wood: 20, ore: 20, crystal: 20 }, req: ['hall3', 'fort3', 'special'] },
  u1: { utier: 1, cost: { gold: 1000, wood: 5 }, req: ['d1'] },
  u2: { utier: 2, cost: { gold: 1500, wood: 5, ore: 5 }, req: ['d2'] },
  u3: { utier: 3, cost: { gold: 3000, ore: 10, crystal: 3 }, req: ['d3'] },
  u4: { utier: 4, cost: { gold: 5000, wood: 10, crystal: 5 }, req: ['d4'] },
  u5: { utier: 5, cost: { gold: 10000, ore: 15, crystal: 15 }, req: ['d5', 'fort2'] },
};
const BUILD_ORDER = ['hall1', 'hall2', 'hall3', 'fort1', 'fort2', 'fort3', 'd1', 'u1', 'd2', 'u2', 'd3', 'u3', 'd4', 'u4', 'd5', 'u5', 'tavern', 'market', 'tradeguild', 'silo', 'treasury', 'temple', 'lookout', 'mage1', 'mage2', 'mage3', 'forge', 'muster', 'academy', 'waygate', 'special', 'wonder'];

const HEROES = {
  dawn: [
    { name: 'Ser Aldric', cls: 'might', pic: '🤴' }, { name: 'Ser Corwin', cls: 'might', pic: '🤴' },
    { name: 'Brother Caelan', cls: 'magic', pic: '🧔' }, { name: 'Sister Ilsa', cls: 'magic', pic: '👩‍🦳' },
  ],
  grave: [
    { name: 'Lord Morvane', cls: 'might', pic: '🦹‍♂️' }, { name: 'Varn the Draug', cls: 'might', pic: '🦹‍♀️' },
    { name: 'Vesh the Pale', cls: 'magic', pic: '🧙‍♂️' }, { name: 'Old Crane', cls: 'magic', pic: '👴' },
  ],
  iron: [
    { name: 'Grukk Ironjaw', cls: 'might', pic: '🧔🏽' }, { name: 'Kragga the Slayer', cls: 'might', pic: '👩🏽‍🦰' },
    { name: 'Gizzik the Rouser', cls: 'magic', pic: '👵🏽' }, { name: 'Thrak the Seer', cls: 'magic', pic: '👳🏽' },
  ],
};
Object.assign(HEROES, {
  sylvan: [{ name: 'Lord Aelthar', cls: 'might', pic: '🧝' }, { name: 'Lady Sylwen', cls: 'might', pic: '🧝‍♀️' }, { name: 'Thalion Starweaver', cls: 'magic', pic: '🧝‍♂️' }, { name: 'Mirael the Enchantress', cls: 'magic', pic: '🧚' }],
  dwarf: [{ name: 'Thane Durgan', cls: 'might', pic: '🧔' }, { name: 'Brenna Ironhelm', cls: 'might', pic: '👩‍🦰' }, { name: 'Runelord Orrin', cls: 'magic', pic: '🧙' }, { name: 'Old Gamlin', cls: 'magic', pic: '👴' }],
  drake: [{ name: 'Kharos Flameheart', cls: 'might', pic: '🐲' }, { name: 'Vreya Blademaster', cls: 'might', pic: '🐉' }, { name: 'Sslith the Prophet', cls: 'magic', pic: '🦎' }, { name: 'Warden Thrax', cls: 'magic', pic: '🐲' }],
  dune: [{ name: 'Sheikh Azran', cls: 'might', pic: '👳' }, { name: 'Nadira Swiftblade', cls: 'might', pic: '🧕' }, { name: 'Qadir the Luminary', cls: 'magic', pic: '🧙' }, { name: 'Rasha the Wayfarer', cls: 'magic', pic: '🧕' }],
});
const CLASS_NAME = {
  dawn: { might: 'Knight', magic: 'Cleric' },
  grave: { might: 'Death Knight', magic: 'Necromancer' },
  iron: { might: 'Warlord', magic: 'Shaman' },
  sylvan: { might: 'Warden', magic: 'Druid' },
  dwarf: { might: 'Thane', magic: 'Runepriest' },
  drake: { might: 'Flamelord', magic: 'Seer' },
  dune: { might: 'Sheikh', magic: 'Mystic' },
};
const CLASS_START = {
  dawn: { might: ['leadership', 'offense'], magic: ['sp_heal', 'sp_bless'] },
  grave: { might: ['armor', 'offense'], magic: ['sp_raise', 'sp_weakness'] },
  iron: { might: ['offense', 'logistics'], magic: ['sp_lightning', 'sp_haste'] },
  sylvan: { might: ['archery', 'offense'], magic: ['sp_entangle', 'sp_heal'] },
  dwarf: { might: ['armor', 'offense'], magic: ['sp_runeshield', 'sp_shield'] },
  drake: { might: ['offense', 'logistics'], magic: ['sp_firebolt', 'sp_haste'] },
  dune: { might: ['logistics', 'offense'], magic: ['sp_sandstorm', 'sp_slow'] },
};

// Ranked skill lines. lv: hero level needed for each rank; vals: effect per rank; fmt: text for one rank's value.
const pct = v => Math.round(v * 100) + '%';
const SKILL_LINES = {
  offense:    { name: 'Offense', icon: '🗡️', school: 'might', lv: [1, 5, 10], vals: [0.1, 0.2, 0.3], fmt: v => `+${pct(v)} melee damage` },
  archery:    { name: 'Archery', icon: '🎯', school: 'might', lv: [1, 5, 10], vals: [0.12, 0.24, 0.36], fmt: v => `+${pct(v)} ranged damage` },
  armor:      { name: 'Defense', icon: '🛡️', school: 'might', lv: [1, 5, 10], vals: [0.08, 0.16, 0.24], fmt: v => `Creatures take ${pct(v)} less damage` },
  leadership: { name: 'Leadership', icon: '🚩', school: 'might', lv: [1, 5, 10], vals: [1, 2, 3], fmt: v => `+${v} morale` },
  tactics:    { name: 'Tactics', icon: '♟️', school: 'might', lv: [3, 9], vals: [1, 2], fmt: v => `+${v} speed and +${v * 2} initiative` },
  command:    { name: 'Command', icon: '👑', school: 'might', lv: [6, 12], vals: [2, 4], fmt: v => `+${v} attack and defense` },
  fury:       { name: 'Battle Fury', icon: '💥', school: 'might', lv: [2, 6, 11], vals: [0.5, 1, 1.5], fmt: v => `Hero strikes deal +${pct(v)} damage` },
  luck:       { name: 'Fortune', icon: '🍀', school: 'might', lv: [1, 5, 10], vals: [1, 2, 3], fmt: v => `+${v} luck` },
  logistics:  { name: 'Logistics', icon: '🥾', school: 'adventure', lv: [1, 4, 8], vals: [0.15, 0.3, 0.45], fmt: v => `+${pct(v)} movement on the map` },
  scouting:   { name: 'Scouting', icon: '🔭', school: 'adventure', lv: [1, 4], vals: [3, 6], fmt: v => `+${v} sight radius` },
  estates:    { name: 'Estates', icon: '💰', school: 'adventure', lv: [1, 4, 8], vals: [250, 500, 1000], fmt: v => `+${v} gold per day` },
  learning:   { name: 'Learning', icon: '📜', school: 'adventure', lv: [2, 7], vals: [0.2, 0.4], fmt: v => `+${pct(v)} experience` },
  wisdom:     { name: 'Wisdom', icon: '🔷', school: 'magic', lv: [2, 6, 11], vals: [0.4, 0.8, 1.2], fmt: v => `+${pct(v)} maximum mana, faster recovery` },
  sorcery:    { name: 'Sorcery', icon: '🌀', school: 'magic', lv: [3, 7, 12], vals: [0.15, 0.3, 0.45], fmt: v => `+${pct(v)} spell damage` },
  focus:      { name: 'Arcane Focus', icon: '🧿', school: 'magic', lv: [2, 6, 10], vals: [1, 2, 3], fmt: v => `Spells cost ${v} less mana` },
  // faction lines: only heroes of that faction can learn them; every hero starts with rank I
  grace:      { name: 'Divine Grace', icon: '😇', faction: 'dawn', lv: [1, 5, 10], vals: [0.1, 0.2, 0.3], fmt: v => `After a victory, ${pct(v)} of your fallen living creatures return` },
  zeal:       { name: 'Holy Zeal', icon: '☀️', faction: 'dawn', lv: [4, 9], vals: [0.2, 0.4], fmt: v => `+${pct(v)} damage against undead and +1 morale` },
  necromancy: { name: 'Necromancy', icon: '⚰️', faction: 'grave', lv: [1, 5, 10], vals: [0.1, 0.2, 0.3], fmt: (v, r) => `Raise ${pct(v)} of slain living enemies as ${r >= 3 ? 'Revenants' : 'Skeletons'}` },
  darkritual: { name: 'Dark Ritual', icon: '🕯️', faction: 'grave', lv: [3, 8], vals: [0.3, 0.6], fmt: v => `Raise Dead and Death Coil gain +${pct(v)} power and cost ${v >= 0.6 ? 4 : 2} less mana` },
  warcry:     { name: 'Warcry', icon: '📣', faction: 'iron', lv: [1, 5, 10], vals: [0.15, 0.3, 0.45], fmt: v => `+${pct(v)} damage in the first two rounds` },
  nature:     { name: "Nature's Gift", icon: '🌱', faction: 'sylvan', lv: [1, 5, 10], vals: [0.04, 0.08, 0.12], fmt: v => `Living stacks heal ${pct(v)} of their health each turn` },
  wildhunt:   { name: 'Wild Hunt', icon: '🏹', faction: 'sylvan', lv: [4, 9], vals: [0.15, 0.3], fmt: v => `+${pct(v)} ranged damage` },
  runecraft:  { name: 'Runecraft', icon: 'ᚱ', faction: 'dwarf', lv: [1, 5, 10], vals: [2, 4, 6], fmt: v => `+${v} defense for your creatures` },
  mining:     { name: 'Deep Mining', icon: '⛏️', faction: 'dwarf', lv: [3, 8], vals: [1, 2], fmt: v => `+${v} ore and +${v} crystal per day` },
  dragonfire: { name: 'Dragonfire', icon: '🔥', faction: 'drake', lv: [1, 5, 10], vals: [0.15, 0.3, 0.45], fmt: v => `+${pct(v)} ranged damage and fire spell power` },
  scales:     { name: 'Dragon Scales', icon: '🐉', faction: 'drake', lv: [4, 9], vals: [0.1, 0.2], fmt: v => `Creatures take ${pct(v)} less damage` },
  raider:     { name: 'Desert Raider', icon: '🐪', faction: 'dune', lv: [1, 5, 10], vals: [0.15, 0.3, 0.45], fmt: v => `+${pct(v)} movement; loot ${Math.round(v * 2000)} gold after each victory` },
  mirage:     { name: 'Mirage', icon: '🌫️', faction: 'dune', lv: [4, 9], vals: [0.15, 0.3], fmt: v => `Enemy ranged attacks deal ${pct(v)} less damage` },
  bloodrage:  { name: 'Blood Rage', icon: '🩸', faction: 'iron', lv: [4, 9], vals: [1, 2], fmt: v => `Creatures gain +${v * 2} attack, but -${v} defense` },
};
const SKILLS = SKILL_LINES; // older name
const RANK_NAME = ['', 'I', 'II', 'III'];
const SPELL_RANK_LV = [0, 4, 8]; // extra hero levels needed for spell ranks II and III
const SPELL_RANK_MULT = [1, 1.5, 2.1];

// t: dmg (enemy), heal (ally), buff (ally), debuff (enemy), area (enemy area), mass (all allies)
const SPELLS = {
  sp_firebolt:  { name: 'Firebolt', icon: '🔥', lvl: 1, mana: 6, t: 'dmg', fire: true, base: 25, per: 8, desc: 'Burns one enemy stack.' },
  sp_heal:      { name: 'Mending Light', icon: '💖', lvl: 1, mana: 6, t: 'heal', base: 30, per: 9, desc: 'Heals an allied stack and revives fallen living creatures.' },
  sp_bless:     { name: 'Righteous Might', icon: '💪', lvl: 1, mana: 5, t: 'buff', fx: 'atk', amt: 4, desc: '+4 attack for 3 rounds.' },
  sp_shield:    { name: 'Stoneskin', icon: '🪨', lvl: 1, mana: 5, t: 'buff', fx: 'def', amt: 5, desc: '+5 defense for 3 rounds.' },
  sp_weakness:  { name: 'Wither', icon: '🥀', lvl: 1, mana: 5, t: 'debuff', fx: 'atk', amt: -4, desc: '-4 attack to an enemy for 3 rounds.' },
  sp_haste:     { name: 'Haste', icon: '💨', lvl: 2, mana: 6, t: 'buff', fx: 'spd', amt: 2, desc: '+2 speed and +4 initiative for 3 rounds.' },
  sp_slow:      { name: 'Slow', icon: '🐌', lvl: 2, mana: 6, t: 'debuff', fx: 'spd', amt: -2, desc: '-2 speed and -4 initiative for 3 rounds.' },
  sp_lightning: { name: 'Lightning', icon: '⚡', lvl: 2, mana: 9, t: 'dmg', base: 35, per: 11, desc: 'Strikes one enemy stack with lightning.' },
  sp_raise:     { name: 'Raise Dead', icon: '⚰️', lvl: 1, mana: 10, t: 'heal', base: 40, per: 12, undeadOnly: true, faction: 'grave', ritual: true, desc: 'Restores an undead stack, including the fallen.' },
  sp_deathcoil: { name: 'Death Coil', icon: '🌀', lvl: 3, mana: 9, t: 'drain', base: 30, per: 10, faction: 'grave', ritual: true, desc: 'Withers an enemy stack and pours the stolen life into your most wounded undead stack.' },
  sp_smite:     { name: 'Smite', icon: '✴️', lvl: 2, mana: 8, t: 'dmg', base: 28, per: 9, holy: true, faction: 'dawn', desc: 'Holy light strikes one enemy; double damage against undead.' },
  sp_entangle:  { name: 'Entangle', icon: '🌿', lvl: 1, mana: 6, t: 'debuff', fx: 'spd', amt: -3, faction: 'sylvan', desc: 'Roots grip an enemy stack: -3 speed and initiative.' },
  sp_runeshield:{ name: 'Rune Shield', icon: 'ᚱ', lvl: 2, mana: 12, t: 'massbuff', fx: 'def', amt: 3, faction: 'dwarf', desc: '+3 defense for every creature you lead, for 2 rounds.' },
  sp_firestorm: { name: 'Firestorm', icon: '🌋', lvl: 3, mana: 13, t: 'area', base: 30, per: 9, fire: true, faction: 'drake', desc: 'Drakefire rains on a 3x3 area.' },
  sp_sandstorm: { name: 'Sandstorm', icon: '🌪️', lvl: 2, mana: 10, t: 'area', base: 18, per: 6, faction: 'dune', desc: 'A blinding sandstorm scours a 3x3 area.' },
  sp_battlecry: { name: 'Battle Cry', icon: '📯', lvl: 3, mana: 12, t: 'massbuff', fx: 'atk', amt: 3, faction: 'iron', desc: '+3 attack for every creature you lead, for 2 rounds.' },
  sp_frost:     { name: 'Frost Nova', icon: '❄️', lvl: 4, mana: 12, t: 'area', base: 20, per: 7, desc: 'Freezes all enemies in a 3x3 area.' },
  sp_meteor:    { name: 'Meteor Storm', icon: '☄️', lvl: 7, mana: 18, t: 'area', fire: true, base: 40, per: 12, desc: 'Massive damage to enemies in a 3x3 area.' },
  // Reputation abilities (granted automatically)
  sp_benediction: { name: 'Benediction', icon: '🕊️', lvl: 99, mana: 14, t: 'mass', base: 20, per: 6, rep: 'mercy', desc: 'Heals every allied stack and grants +1 morale for the battle.' },
  sp_bloodfury:   { name: 'Bloodfury', icon: '🩸', lvl: 99, mana: 14, t: 'massbuff', rep: 'wrath', desc: 'All your creatures deal +30% damage for 2 rounds.' },
};

const ARTIFACTS = {
  sword:   { name: 'Sword of Valor', icon: '🗡️', desc: '+2 attack', atk: 2 },
  shield:  { name: 'Tower Shield', icon: '🛡️', desc: '+2 defense', def: 2 },
  ring:    { name: 'Ring of Insight', icon: '💍', desc: '+2 spell power', sp: 2 },
  tome:    { name: 'Tome of Ages', icon: '📕', desc: '+2 knowledge', kn: 2 },
  boots:   { name: 'Boots of the Road', icon: '👢', desc: '+300 movement', mp: 300 },
  amulet:  { name: 'Amulet of Courage', icon: '📿', desc: '+1 morale', morale: 1 },
  charm:   { name: 'Rabbit Charm', icon: '🐇', desc: '+1 luck', luck: 1 },
  crown:   { name: 'Crown of Command', icon: '👑', desc: '+1 to all stats', atk: 1, def: 1, sp: 1, kn: 1 },
  banner:  { name: 'War Banner', icon: '🚩', desc: '+1 speed for your creatures', spd: 1 },
  purse:   { name: 'Endless Purse', icon: '👛', desc: '+250 gold per day', gold: 250 },
  orb:     { name: 'Orb of Storms', icon: '🔮', desc: '+3 spell power', sp: 3 },
  helm:    { name: 'Helm of the Bulwark', icon: '⛑️', desc: '+3 defense', def: 3 },
  // set pieces: wearing several from one set unlocks extra power
  sunblade:  { name: 'Dawnbringer Blade', icon: '⚔️', desc: '+3 attack', atk: 3, set: 'sun' },
  sunshield: { name: 'Aegis of the Dawn', icon: '🔰', desc: '+3 defense', def: 3, set: 'sun' },
  sunhelm:   { name: 'Helm of First Light', icon: '🪖', desc: '+1 defense, +1 morale', def: 1, morale: 1, set: 'sun' },
  staff:     { name: 'Staff of the Archmage', icon: '🪄', desc: '+3 spell power', sp: 3, set: 'mage' },
  robe:      { name: 'Robe of Stars', icon: '🥻', desc: '+3 knowledge', kn: 3, set: 'mage' },
  hat:       { name: 'Hat of Many Riddles', icon: '🎩', desc: '+1 spell power, +1 knowledge', sp: 1, kn: 1, set: 'mage' },
  cloak:     { name: 'Traveller\'s Cloak', icon: '🧥', desc: '+1 luck', luck: 1, set: 'way' },
  compass:   { name: 'Pathfinder\'s Compass', icon: '🧭', desc: '+200 movement', mp: 200, set: 'way' },
};
ARTIFACTS.boots.set = 'way';
const ART_SETS = {
  sun:  { name: 'Regalia of the Dawn', items: ['sunblade', 'sunshield', 'sunhelm'], b2: { morale: 1, desc: '+1 morale' }, b3: { atk: 3, def: 3, desc: '+3 attack and +3 defense' } },
  mage: { name: 'Archmage\'s Vestments', items: ['staff', 'robe', 'hat'], b2: { sp: 2, desc: '+2 spell power' }, b3: { kn: 4, sp: 2, desc: '+2 spell power and +4 knowledge' } },
  way:  { name: 'Wayfarer\'s Kit', items: ['boots', 'cloak', 'compass'], b2: { mp: 300, desc: '+300 movement' }, b3: { spd: 1, luck: 1, desc: '+1 creature speed and +1 luck' } },
};
// sets a hero is wearing: [{ id, n, bonuses: [bonus objects that apply] }]
function heroSets(h) {
  const out = [];
  for (const id in ART_SETS) { const S = ART_SETS[id]; const n = S.items.filter(k => h.arts.includes(k)).length; if (n) out.push({ id, S, n, on: [n >= 2 && S.b2, n >= 3 && S.b3].filter(Boolean) }); }
  return out;
}
// an artifact stat summed over items worn plus active set bonuses
function artSum(h, key) {
  let v = 0; for (const a of h.arts) v += ARTIFACTS[a][key] || 0;
  for (const s of heroSets(h)) for (const b of s.on) v += b[key] || 0;
  return v;
}

// adventure-map traits of each faction
const MAP_TRAITS = {
  dawn:   { road: 55, desc: 'Royal highways: roads cost less to travel.' },
  grave:  { native: ['dead', 'waste'], desc: 'Deathless march: deadlands and wastes barely slow them.' },
  iron:   { native: ['waste', 'dirt'], desc: 'Warpath: wastes and highlands barely slow them.' },
  sylvan: { native: ['grass'], vision: 2, desc: 'Woodwise: quick in grassland and they see 2 tiles further.' },
  dwarf:  { native: ['snow', 'dirt'], desc: 'Mountain-born: frostfields and highlands barely slow them.' },
  drake:  { fly: true, flat: true, desc: 'Winged: they fly over lakes and rivers and ignore rough ground.' },
  dune:   { native: ['sand', 'waste'], desc: 'Desert riders: sand and wastes barely slow them.' },
};
const XP_TABLE = [0, 0, 1000, 2000, 3200, 4600, 6200, 8000, 10000, 12200, 14700, 17500, 20600, 24300, 28800, 34000, 40000, 47000, 55000, 64000, 75000];

const TERRAIN = {
  grass: { name: 'Grassland', base: [92, 140, 58], cost: 100 },
  dead:  { name: 'Deadlands', base: [86, 80, 92], cost: 110 },
  waste: { name: 'Red Waste', base: [168, 108, 62], cost: 100 },
  snow:  { name: 'Frostfields', base: [214, 222, 230], cost: 125 },
  dirt:  { name: 'Highlands', base: [128, 116, 74], cost: 100 },
  sand:  { name: 'Sun Desert', base: [214, 184, 120], cost: 115 },
};
const TERRAIN_IDS = Object.keys(TERRAIN);

// Upgrade pairs per base unit: [A, B]
const UPGRADE_OF = {};
for (const k in UNITS) { const u = UNITS[k]; if (u.up) (UPGRADE_OF[u.up] = UPGRADE_OF[u.up] || []).push(k); }
function baseOf(uid) { return UNITS[uid].up || uid; }
for (const k in SPELLS) SPELLS[k].id = k;
for (const k in SKILL_LINES) SKILL_LINES[k].id = k;
FACTIONS.sylvan.lines = ['nature', 'wildhunt']; FACTIONS.dwarf.lines = ['runecraft', 'mining']; FACTIONS.drake.lines = ['dragonfire', 'scales']; FACTIONS.dune.lines = ['raider', 'mirage'];
FACTIONS.dawn.lines = ['grace', 'zeal']; FACTIONS.grave.lines = ['necromancy', 'darkritual']; FACTIONS.iron.lines = ['warcry', 'bloodrage'];
// map/battle decoration set to use for each terrain
const TER_DECAL = { grass: 'grass', dirt: 'dirt', snow: 'snow', dead: 'dead', waste: 'waste', sand: 'waste' };
