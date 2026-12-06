'use strict';
// ===== Shards of Aldenmere: game data (no drawing or browser code here) =====
// Art is shared with Emberfall, which lives next to this game on the same site.
const ART = '../emberfall/art/';

const CLASSES = {
  warrior: {
    name: 'Warrior', resource: 'rage', resMax: 100,
    base: { str: 14, agi: 8, sta: 14 }, perLevel: { str: 2, agi: 1, sta: 2 },
    sprite: 'heroes/dawn_0.webp', portrait: 'portraits/hero_dawn_0.webp',
    start: ['strike', 'charge'],
  },
};

// Abilities. range in tiles; cd in seconds; cost in the class resource.
const ABILITIES = {
  strike:  { name: 'Heroic Strike', icon: '⚔️', lvl: 1, cost: 15, cd: 0, range: 1.7, kind: 'melee', mult: 1.0, bonus: 6, perLvl: 2.5, desc: 'A powerful blow: weapon damage plus extra damage.' },
  charge:  { name: 'Charge', icon: '🐂', lvl: 1, cost: 0, cd: 12, range: 12, minRange: 3, kind: 'charge', gain: 20, stun: 1.2, offGcd: true, desc: 'Rush to an enemy 3–12 yards away, stunning it and generating 20 rage.' },
  shout:   { name: 'Battle Shout', icon: '📯', lvl: 2, cost: 10, cd: 0, kind: 'buff', buff: 'shout', train: 20, desc: 'Raises your attack power for 2 minutes.' },
  rend:    { name: 'Rend', icon: '🩸', lvl: 4, cost: 10, cd: 0, range: 1.7, kind: 'dot', dot: 'rend', train: 60, desc: 'Wounds the target, causing bleed damage over 12 seconds.' },
  thunder: { name: 'Thunder Clap', icon: '⚡', lvl: 6, cost: 20, cd: 6, kind: 'aoe', radius: 3.2, mult: 0.6, bonus: 10, perLvl: 2, slow: 0.5, train: 150, desc: 'Blasts nearby enemies, dealing damage and slowing them.' },
  intimidate: { name: 'Intimidating Shout', icon: '😨', lvl: 7, cost: 25, cd: 60, kind: 'fear', radius: 6, train: 220, desc: 'Up to 4 nearby enemies (never your target or elites) cower in fear for 8 seconds. Hitting one breaks its fear.' },
  victory: { name: 'Victory Rush', icon: '🏆', lvl: 8, cost: 0, cd: 0, range: 1.7, kind: 'victory', mult: 0.8, heal: 0.2, train: 300, desc: 'Usable for 20 seconds after you defeat an enemy: strike and heal 20% of your health.' },
  shieldwall: { name: 'Shield Block', icon: '🛡️', lvl: 10, cost: 15, cd: 20, kind: 'buff', buff: 'block', offGcd: true, train: 500, desc: 'Halves the damage you take for 6 seconds.' },
};
const BUFFS = {
  shout: { name: 'Battle Shout', icon: '📯', dur: 120, ap: 0.15 },
  block: { name: 'Shield Block', icon: '🛡️', dur: 6, dmgTaken: 0.5 },
  rend:  { name: 'Rend', icon: '🩸', dur: 12, tick: 3, dmg: lvl => 5 + lvl * 3 },
  slow:  { name: 'Slowed', icon: '🐌', dur: 6, speed: 0.55 },
  stun:  { name: 'Stunned', icon: '💫', dur: 1.2 },
  victory: { name: 'Victorious', icon: '🏆', dur: 20 },
  fear: { name: 'Feared', icon: '😨', dur: 8 },
  web:   { name: 'Webbed', icon: '🕸️', dur: 3, speed: 0.15 },
  poison: { name: 'Poison', icon: '🧪', dur: 9, tick: 3, dmg: lvl => 3 + lvl * 2 },
  wellfed: { name: 'Well Fed', icon: '🍖', dur: 600, sta: 3 },
};

// Monsters. hp/dmg are at level 1 and grow per level.
const MOBS = {
  wolf:    { name: 'Greyfang Wolf', art: 'units/wolf.webp', h: 1.5, hp: 42, hpL: 16, dmg: 4, dmgL: 1.6, speed: 4.2, aggro: 6, swing: 2.0, loot: 'beast' },
  boar:    { name: 'Bristleback Boar', art: 'units/bear.webp', h: 1.6, hp: 50, hpL: 18, dmg: 4.5, dmgL: 1.7, speed: 3.6, aggro: 5, swing: 2.2, loot: 'beast', tint: 0 },
  thug:    { name: 'Redcap Thug', art: 'units/bandit.webp', h: 2.1, hp: 55, hpL: 19, dmg: 5, dmgL: 1.9, speed: 3.8, aggro: 7, swing: 2.0, loot: 'humanoid' },
  cutter:  { name: 'Redcap Cutthroat', art: 'units/pillager.webp', h: 2.0, hp: 48, hpL: 17, dmg: 5.5, dmgL: 2.0, speed: 4.0, aggro: 7, swing: 1.8, loot: 'humanoid' },
  spider:  { name: 'Silkfang Lurker', art: 'units/spider.webp', h: 1.5, hp: 58, hpL: 20, dmg: 5.5, dmgL: 2.1, speed: 4.0, aggro: 6, swing: 2.0, loot: 'spider', poison: 0.25 },
  bear:    { name: 'Thornwood Bear', art: 'units/bear.webp', h: 2.2, hp: 75, hpL: 26, dmg: 6.5, dmgL: 2.3, speed: 3.8, aggro: 6, swing: 2.4, loot: 'beast' },
  // named elites
  grell:   { name: 'Grell the Butcher', art: 'units/brute.webp', h: 2.8, hp: 160, hpL: 40, dmg: 8, dmgL: 2.8, speed: 3.8, aggro: 8, swing: 2.4, loot: 'humanoid', elite: true, enrage: 0.3 },
  silkmother: { name: 'Mother Silkfang', art: 'units/spider.webp', h: 3.0, hp: 220, hpL: 45, dmg: 9, dmgL: 3, speed: 3.4, aggro: 8, swing: 2.2, loot: 'spider', elite: true, poison: 0.4, webber: true },
};

// Item slots and rarities
const SLOTS = ['head', 'chest', 'legs', 'hands', 'feet', 'weapon', 'shield'];
const SLOT_NAME = { head: 'Head', chest: 'Chest', legs: 'Legs', hands: 'Hands', feet: 'Feet', weapon: 'Main hand', shield: 'Off hand' };
const SLOT_ICON = { head: '⛑️', chest: '🥋', legs: '👖', hands: '🧤', feet: '🥾', weapon: '🗡️', shield: '🛡️' };
const RARITY = [
  { name: 'Poor', color: '#9d9d9d', mult: 0.6 }, { name: 'Common', color: '#ffffff', mult: 1 },
  { name: 'Uncommon', color: '#1eff00', mult: 1.35 }, { name: 'Rare', color: '#0070dd', mult: 1.75 }, { name: 'Epic', color: '#a335ee', mult: 2.3 },
];
const ITEM_NAMES = {
  head: ['Cap', 'Helm', 'Coif', 'Sallet'], chest: ['Jerkin', 'Hauberk', 'Breastplate', 'Tunic'], legs: ['Leggings', 'Greaves', 'Legguards'],
  hands: ['Gloves', 'Gauntlets', 'Grips'], feet: ['Boots', 'Sabatons', 'Treads'], weapon: ['Sword', 'Axe', 'Mace', 'Broadsword'], shield: ['Buckler', 'Shield', 'Kite Shield'],
};
const ITEM_ADJ = { 0: ['Frayed', 'Cracked', 'Rusty'], 1: ['Sturdy', 'Plain', 'Militia'], 2: ['Reinforced', 'Thornvale', 'Ranger\'s', 'Soldier\'s'], 3: ['Brightwater', 'Knight\'s', 'Valiant'], 4: ['Silkfang', 'Kingsguard'] };
const SUFFIX = { str: 'of the Bear', sta: 'of the Bulwark', agi: 'of the Fox' };
// junk and trade goods dropped by creature families
const JUNK = {
  beast: [{ n: 'Matted Fur', v: 6 }, { n: 'Broken Fang', v: 4 }, { n: 'Tough Hide Scrap', v: 9 }],
  humanoid: [{ n: 'Tarnished Ring', v: 14 }, { n: 'Torn Cloak', v: 5 }, { n: 'Dice of Ill Fortune', v: 11 }],
  spider: [{ n: 'Ichor-Stained Leg', v: 7 }, { n: 'Silken Thread', v: 10 }],
};
const CONSUMABLES = {
  potion: { name: 'Healing Draught', icon: '🧪', heal: 0.35, cd: 25, price: 25, sell: 6, desc: 'Restores 35% of your health.' },
  bread: { name: 'Honey Bread', icon: '🍞', food: true, price: 10, sell: 2, desc: 'Eat out of combat to recover health quickly; grants Well Fed (+3 Stamina) for 10 minutes.' },
};

const XP_NEXT = [0, 400, 900, 1500, 2200, 3000, 3900, 4900, 6000, 7200, 9000, 9800, 10600, 11400, 12200, 13000, 13800, 14600, 15400, 16200];
for (let L = 20; L < 50; L++) XP_NEXT[L] = 16200 + (L - 19) * 600; // levels 20-50: the three high zones
const MAX_LEVEL = 50;

// ===== The starting zone: Thornvale =====
const NPCS = {
  maren:   { name: 'Elder Maren', title: 'Village Elder', art: 'heroes/dawn_3.webp', portrait: 'portraits/hero_dawn_3.webp', x: 60, y: 82 },
  caelan:  { name: 'Brother Caelan', title: 'Priest of the Dawn', art: 'heroes/dawn_2.webp', portrait: 'portraits/hero_dawn_2.webp', x: 66, y: 86 },
  hobb:    { name: 'Farmer Hobb', title: 'Mill Keeper', art: 'units/militia.webp', portrait: 'portraits/militia.webp', x: 92, y: 60 },
  tamsin:  { name: 'Captain Tamsin', title: 'Watch Captain', art: 'units/pikeman.webp', portrait: 'portraits/pikeman.webp', x: 72, y: 76 },
  gamlin:  { name: 'Gamlin', title: 'Innkeeper', art: 'heroes/dwarf_3.webp', portrait: 'portraits/hero_dwarf_3.webp', x: 55, y: 88, role: 'inn' },
  odessa:  { name: 'Odessa', title: 'Merchant', art: 'heroes/dune_3.webp', portrait: 'portraits/hero_dune_3.webp', x: 63, y: 92, role: 'vendor' },
  bram:    { name: 'Weaponmaster Bram', title: 'Warrior Trainer', art: 'heroes/dawn_1.webp', portrait: 'portraits/hero_dawn_1.webp', x: 69, y: 90, role: 'trainer' },
};
// Quests. kinds: kill {mob, n}, collect {item, n, from: mob family or 'node'}, talk {npc}, explore {area}
const QUESTS = {
  q1: { name: 'A Restless Valley', giver: 'maren', turnin: 'tamsin', lvl: 1, xp: 120, gold: 0, kind: 'talk',
    text: 'Our scouts say wolves and worse are stirring in the valley. Report to Captain Tamsin by the north gate; she will know what to do with a sword like yours.',
    done: 'Good, another blade. The valley needs it.' },
  q2: { name: 'Wolves at the Mill', giver: 'tamsin', turnin: 'hobb', lvl: 1, xp: 300, gold: 15, kind: 'kill', mob: 'wolf', n: 8, req: ['q1'],
    text: 'Greyfang wolves have been raiding Farmer Hobb\'s mill to the northeast. Thin the pack: slay 8 of them, then see Hobb.', done: 'Eight of the beasts! The mill can breathe again.' },
  q3: { name: 'Pelts for the Winter', giver: 'hobb', turnin: 'hobb', lvl: 2, xp: 280, gold: 20, kind: 'collect', item: 'Greyfang Pelt', n: 6, mob: 'wolf', chance: 0.6, req: ['q2'],
    text: 'Winter comes early to Thornvale. Bring me 6 good Greyfang pelts and I\'ll see you\'re paid.', done: 'Lovely thick pelts. Here\'s your coin.', reward: 'feet' },
  q4: { name: 'Tusks and Trouble', giver: 'hobb', turnin: 'hobb', lvl: 3, xp: 360, gold: 20, kind: 'kill', mob: 'boar', n: 6, req: ['q2'],
    text: 'Bristleback boars are rooting up the fields south of the mill. Drive them off: six should do it.', done: 'The fields are safe. My thanks.' },
  q5: { name: 'The Redcap Camp', giver: 'tamsin', turnin: 'tamsin', lvl: 4, xp: 520, gold: 35, kind: 'kill', mob: 'thug', n: 8, req: ['q2'],
    text: 'Bandits calling themselves the Redcaps have made camp east of the river. Break them: slay 8 Redcap Thugs.', done: 'That will make them think twice.', reward: 'weapon' },
  q6: { name: 'Stolen Supplies', giver: 'caelan', turnin: 'caelan', lvl: 4, xp: 480, gold: 30, kind: 'node', item: 'Temple Supply Crate', n: 5, area: 'camp', req: ['q1'],
    text: 'The Redcaps stole our temple\'s supplies. The crates must still be in their camp to the east. Bring back 5 of them, and may the Dawn guard you.', done: 'Bless you. The sick will be fed tonight.' },
  q7: { name: 'Grell the Butcher', giver: 'tamsin', turnin: 'tamsin', lvl: 6, xp: 900, gold: 60, kind: 'kill', mob: 'grell', n: 1, req: ['q5'],
    text: 'Their leader, Grell the Butcher, hides at the heart of the camp. He is dangerous; go when you are ready, and end him.', done: 'Grell is dead? Thornvale owes you a great debt.', reward: 'chest' },
  q8: { name: 'Into the Silkwood', giver: 'maren', turnin: 'maren', lvl: 6, xp: 700, gold: 40, kind: 'kill', mob: 'spider', n: 10, req: ['q2'],
    text: 'Travellers vanish on the road north through the Silkwood. Something breeds there. Kill 10 Silkfang Lurkers.', done: 'Webs and fangs... worse than we feared.' },
  q9: { name: 'The Old Watchtower', giver: 'caelan', turnin: 'caelan', lvl: 5, xp: 450, gold: 25, kind: 'explore', area: 'tower', req: ['q1'],
    text: 'The old watchtower in the northwest saw the valley\'s first light. Climb to it and tell me what you see.', done: 'So the beacon still stands. There is hope yet.' },
  q10: { name: 'Bear Necessities', giver: 'hobb', turnin: 'hobb', lvl: 7, xp: 760, gold: 40, kind: 'collect', item: 'Thornwood Bear Claw', n: 5, mob: 'bear', chance: 0.7, req: ['q4'],
    text: 'Bears in the Thornwood to the west have taken three of my sheep. Bring me 5 of their claws as proof they\'ve paid.', done: 'That will teach them. Here.', reward: 'hands' },
  q11: { name: 'Mother of the Silkwood', giver: 'maren', turnin: 'maren', lvl: 9, xp: 1500, gold: 100, kind: 'kill', mob: 'silkmother', n: 1, req: ['q8'],
    text: 'Deep in the Silkwood lairs the brood mother. Slay Mother Silkfang and the valley will be free of her children.', done: 'You have saved Thornvale. The road north is open, and you have earned your name, hero.', reward: 'weapon', rarity: 4 },
};
// Areas (circles in tiles): spawns and quest/explore targets
const AREAS = {
  town:    { name: 'Brightwater', x: 63, y: 86, r: 11, safe: true },
  mill:    { name: 'Hobb\'s Mill', x: 92, y: 60, r: 9 },
  meadow:  { name: 'Greyfang Meadow', x: 84, y: 42, r: 13, spawns: [['wolf', 9, 1, 3]] },
  fields:  { name: 'South Fields', x: 96, y: 80, r: 11, spawns: [['boar', 7, 2, 4]] },
  camp:    { name: 'Redcap Camp', x: 112, y: 52, r: 12, spawns: [['thug', 7, 4, 6], ['cutter', 4, 4, 6]], boss: ['grell', 7, 114, 50] },
  silk:    { name: 'Silkwood', x: 58, y: 20, r: 14, spawns: [['spider', 11, 6, 8]], boss: ['silkmother', 10, 56, 12] },
  thorn:   { name: 'Thornwood', x: 26, y: 56, r: 12, spawns: [['bear', 7, 7, 9]] },
  tower:   { name: 'Old Watchtower', x: 22, y: 22, r: 4 },
  lake:    { name: 'Mirrormere', x: 34, y: 86, r: 9 },
};

// ===== Talents: two Warrior specialisations. One point per level from level 3. =====
// tier n needs (n-1)*2 points already spent in that tree; abilities granted by a talent are usable only while that setup is active
const TALENT_START = 3;
const TREES = {
  weapons: { name: 'Weapons', role: 'dps', icon: '⚔️', desc: 'Damage: heavy two-handed weapons, crushing blows and bleeding wounds.', talents: [
    { id: 'cruelty', tier: 1, name: 'Cruelty', icon: '🎯', max: 3, desc: r => `+${r}% critical strike chance.` },
    { id: 'impstrike', tier: 1, name: 'Improved Heroic Strike', icon: '⚔️', max: 2, desc: r => `Heroic Strike costs ${r * 2} less rage.` },
    { id: 'deepwounds', tier: 2, name: 'Deep Wounds', icon: '🩸', max: 2, desc: r => `Your critical strikes make the target bleed for ${r * 25}% of the hit over 6 seconds.` },
    { id: 'twohand', tier: 2, name: 'Two-Handed Mastery', icon: '🪓', max: 3, desc: r => `+${r * 4}% damage while wielding a two-handed weapon.` },
    { id: 'imprend', tier: 2, name: 'Improved Rend', icon: '🩸', max: 2, desc: r => `Rend deals ${r * 30}% more damage.` },
    { id: 'sweeping', tier: 3, name: 'Sweeping Strikes', icon: '🌀', max: 1, ability: 'sweeping', desc: () => 'Ability: your next 5 attacks also strike a second nearby enemy.' },
    { id: 'impale', tier: 3, name: 'Impale', icon: '🗡️', max: 2, desc: r => `Your critical strikes deal ${r * 15}% more damage.` },
    { id: 'execute', tier: 4, name: 'Execute', icon: '💀', max: 1, ability: 'execute', desc: () => 'Ability: a finishing blow on an enemy below 20% health, stronger with more rage.' },
    { id: 'weaponmastery', tier: 4, name: 'Weapon Mastery', icon: '⚜️', max: 2, desc: r => `+${r * 2}% chance to hit and ${r * 5}% more weapon damage.` },
    { id: 'mortal', tier: 5, name: 'Mortal Strike', icon: '⚔️', max: 1, ability: 'mortal', desc: () => 'Ability: a brutal strike for 165% weapon damage. 6 second cooldown.' },
    { id: 'bladestorm', tier: 6, name: 'Bladestorm', icon: '🌪️', max: 1, ability: 'bladestorm', desc: () => 'Ability: become a whirlwind of steel for 4 seconds, striking every enemy around you.' },
  ] },
  fury: { name: 'Fury', role: 'dps', icon: '🔥', desc: 'Damage: relentless attacks, rage, frenzy and fighting through the pain.', talents: [
    { id: 'unbridled', tier: 1, name: 'Unbridled Wrath', icon: '✊', max: 3, desc: r => `Your auto-attacks have a ${r * 10}% chance to give 4 extra rage.` },
    { id: 'boomingvoice', tier: 1, name: 'Booming Voice', icon: '📣', max: 2, desc: r => `Battle Shout gives ${r * 5}% more attack power.` },
    { id: 'enrage', tier: 2, name: 'Enrage', icon: '😡', max: 3, desc: r => `After you land a critical strike you deal ${r * 4}% more damage for 8 seconds.` },
    { id: 'bloodcraze', tier: 2, name: 'Blood Craze', icon: '🩸', max: 2, desc: r => `Your critical strikes heal you for ${r * 2}% of your maximum health.` },
    { id: 'flurry', tier: 3, name: 'Flurry', icon: '💨', max: 3, desc: r => `After a critical strike you swing ${r * 8}% faster for 6 seconds.` },
    { id: 'bloodthirst', tier: 3, name: 'Bloodthirst', icon: '🩸', max: 1, ability: 'bloodthirst', desc: () => 'Ability: a savage blow based on attack power that heals you for 5% of your health.' },
    { id: 'rampage', tier: 4, name: 'Rampage', icon: '💪', max: 3, desc: r => `+${r * 3}% Strength.` },
    { id: 'battletrance', tier: 4, name: 'Battle Trance', icon: '💥', max: 2, desc: r => `Heroic Strike and Bloodthirst deal ${r * 10}% more damage.` },
    { id: 'deathwish', tier: 5, name: 'Death Wish', icon: '☠️', max: 1, ability: 'deathwish', desc: () => 'Ability: deal 20% more damage for 20 seconds, but take 5% more.' },
    { id: 'frenzy', tier: 6, name: 'Unending Fury', icon: '🔥', max: 1, desc: () => 'Every critical strike gives 6 rage, and Enrage also makes you 10% faster.' },
  ] },
  bulwark: { name: 'Bulwark', role: 'tank', icon: '🛡️', desc: 'Tank: shields, armour and outlasting every foe.', talents: [
    { id: 'toughness', tier: 1, name: 'Toughness', icon: '⛓️', max: 3, desc: r => `+${r * 6}% armor from items.` },
    { id: 'shieldspec', tier: 1, name: 'Shield Specialization', icon: '🛡️', max: 3, desc: r => `+${r * 2}% block chance; blocking grants ${r * 2} rage.` },
    { id: 'anticipation', tier: 2, name: 'Anticipation', icon: '🦶', max: 3, desc: r => `+${r}% dodge chance.` },
    { id: 'revenge', tier: 2, name: 'Revenge', icon: '↩️', max: 1, ability: 'revenge', desc: () => 'Ability: after you dodge, parry or block, strike back hard for little rage.' },
    { id: 'impthunder', tier: 2, name: 'Improved Thunder Clap', icon: '⚡', max: 2, desc: r => `Thunder Clap costs ${r * 4} less rage and deals ${r * 15}% more damage.` },
    { id: 'vitality', tier: 3, name: 'Vitality', icon: '❤️', max: 2, desc: r => `+${r * 5}% Stamina.` },
    { id: 'shieldslam', tier: 3, name: 'Shield Slam', icon: '💥', max: 1, ability: 'shieldslam', desc: () => 'Ability: slam your shield into the enemy; damage grows with your block value.' },
    { id: 'defiance', tier: 3, name: 'Defiance', icon: '🚩', max: 3, desc: r => `You gain ${r * 15}% more rage from taking damage.` },
    { id: 'concussion', tier: 4, name: 'Concussion Blow', icon: '🔨', max: 1, ability: 'concussion', desc: () => 'Ability: stun the target for 4 seconds. 30 second cooldown.' },
    { id: 'impblock', tier: 4, name: 'Improved Shield Block', icon: '🛡️', max: 2, desc: r => `Shield Block lasts ${r * 2} seconds longer.` },
    { id: 'shieldmastery', tier: 5, name: 'Shield Mastery', icon: '🛡️', max: 2, desc: r => `+${r * 15}% block value.` },
    { id: 'laststand', tier: 5, name: 'Last Stand', icon: '🗿', max: 1, ability: 'laststand', desc: () => 'Ability: gain 30% of your maximum health for 20 seconds.' },
    { id: 'wall', tier: 6, name: 'Shield Wall', icon: '🏰', max: 1, ability: 'wall', desc: () => 'Ability: take 60% less damage for 10 seconds. 3 minute cooldown.' },
  ] },
};
Object.assign(ABILITIES, {
  hamstring:  { name: 'Hamstring', icon: '⛓️', lvl: 12, cost: 10, cd: 0, range: 1.7, kind: 'hamstring', train: 700, desc: 'Cripple the target: light damage and it moves 50% slower for 10 seconds.' },
  cleave:     { name: 'Cleave', icon: '🪓', lvl: 14, cost: 20, cd: 0, range: 1.7, kind: 'cleave', mult: 1.0, bonus: 8, perLvl: 2.5, train: 900, desc: 'Strike your target and one more enemy next to it.' },
  demoshout:  { name: 'Demoralizing Shout', icon: '😱', lvl: 16, cost: 10, cd: 0, kind: 'demo', radius: 5, train: 1100, desc: 'Enemies within 5 yards deal 20% less damage for 30 seconds.' },
  whirlwind:  { name: 'Whirlwind', icon: '🌪️', lvl: 18, cost: 25, cd: 10, kind: 'aoe', radius: 2.8, mult: 1.0, bonus: 6, perLvl: 2, noSlow: true, train: 1400, desc: 'Spin and strike every enemy within reach for full weapon damage.' },
  recklessness: { name: 'Recklessness', icon: '😤', lvl: 20, cost: 0, cd: 180, kind: 'buff', buff: 'reckless', offGcd: true, train: 2000, desc: 'For 12 seconds, +40% critical strike chance, but you take 15% more damage.' },
  sweeping:   { name: 'Sweeping Strikes', icon: '🌀', lvl: 1, cost: 15, cd: 30, kind: 'buff', buff: 'sweeping', offGcd: true, talent: true, desc: 'Your next 5 attacks also strike a second nearby enemy.' },
  execute:    { name: 'Execute', icon: '💀', lvl: 1, cost: 15, cd: 0, range: 1.7, kind: 'execute', talent: true, desc: 'Only on enemies below 20% health. Spends extra rage for more damage.' },
  mortal:     { name: 'Mortal Strike', icon: '⚔️', lvl: 1, cost: 25, cd: 6, range: 1.7, kind: 'melee', mult: 1.65, bonus: 10, perLvl: 3, talent: true, desc: 'A brutal strike for 165% weapon damage.' },
  bladestorm: { name: 'Bladestorm', icon: '🌪️', lvl: 1, cost: 25, cd: 60, kind: 'buff', buff: 'bladestorm', talent: true, desc: 'Strike every nearby enemy repeatedly for 4 seconds.' },
  bloodthirst: { name: 'Bloodthirst', icon: '🩸', lvl: 1, cost: 20, cd: 6, range: 1.7, kind: 'bloodthirst', talent: true, desc: 'Strike for damage based on attack power and heal 5% of your health.' },
  deathwish:  { name: 'Death Wish', icon: '☠️', lvl: 1, cost: 10, cd: 90, kind: 'buff', buff: 'deathwish', offGcd: true, talent: true, desc: 'Deal 20% more damage for 20 seconds, but take 5% more.' },
  revenge:    { name: 'Revenge', icon: '↩️', lvl: 1, cost: 5, cd: 5, range: 1.7, kind: 'revenge', talent: true, desc: 'Usable for 5 seconds after you dodge, parry or block.' },
  shieldslam: { name: 'Shield Slam', icon: '💥', lvl: 1, cost: 20, cd: 6, range: 1.7, kind: 'shieldslam', talent: true, desc: 'Needs a shield. Damage grows with your block value.' },
  concussion: { name: 'Concussion Blow', icon: '🔨', lvl: 1, cost: 15, cd: 30, range: 1.7, kind: 'concussion', talent: true, desc: 'Stun the target for 4 seconds.' },
  laststand:  { name: 'Last Stand', icon: '🗿', lvl: 1, cost: 0, cd: 120, kind: 'buff', buff: 'laststand', offGcd: true, talent: true, desc: 'Gain 30% maximum health for 20 seconds.' },
  wall:       { name: 'Shield Wall', icon: '🏰', lvl: 1, cost: 0, cd: 180, kind: 'buff', buff: 'wall', offGcd: true, talent: true, desc: 'Take 60% less damage for 10 seconds.' },
});
Object.assign(BUFFS, {
  sweeping: { name: 'Sweeping Strikes', icon: '🌀', dur: 15 },
  bladestorm: { name: 'Bladestorm', icon: '🌪️', dur: 4 },
  laststand: { name: 'Last Stand', icon: '🗿', dur: 20, hpMult: 1.3 },
  deepwounds: { name: 'Deep Wounds', icon: '🩸', dur: 6, tick: 2, dmg: () => 0 },
  revengeok: { name: 'Revenge ready', icon: '↩️', dur: 5 },
  hamstring: { name: 'Hamstrung', icon: '⛓️', dur: 10, speed: 0.5 },
  demo: { name: 'Demoralized', icon: '😱', dur: 30, dmgDealt: 0.8 },
  reckless: { name: 'Recklessness', icon: '😤', dur: 12, crit: 0.4, dmgTaken: 1.15 },
  deathwish: { name: 'Death Wish', icon: '☠️', dur: 20, dmgDealt: 1.2, dmgTaken: 1.05 },
  enrage: { name: 'Enraged', icon: '😡', dur: 8 },
  flurry: { name: 'Flurry', icon: '💨', dur: 6 },
  wall: { name: 'Shield Wall', icon: '🏰', dur: 10, dmgTaken: 0.4 },
});
// painted icons for skills, talents and bar items (falls back to the emoji when there is none)
const ICON_ART = new Set(['strike', 'charge', 'shout', 'rend', 'thunder', 'victory', 'shieldwall', 'hamstring', 'cleave', 'demoshout', 'whirlwind', 'recklessness', 'sweeping', 'execute', 'bladestorm', 'mortal', 'bloodthirst', 'deathwish', 'revenge', 'shieldslam', 'laststand', 'concussion', 'wall',
  'cruelty', 'impstrike', 'deepwounds', 'twohand', 'imprend', 'impale', 'weaponmastery', 'unbridled', 'boomingvoice', 'enrage', 'bloodcraze', 'flurry', 'rampage', 'toughness', 'shieldspec', 'anticipation', 'impthunder', 'vitality', 'defiance', 'impblock', 'shieldmastery', 'potion', 'bread', 'battletrance', 'frenzy', 'intimidate']);
const ICON_ALIAS = {};
const ICON_FOR_BUFF = { shout: 'shout', block: 'shieldwall', rend: 'rend', laststand: 'laststand', sweeping: 'sweeping', bladestorm: 'bladestorm', deathwish: 'deathwish', reckless: 'recklessness', enrage: 'enrage', flurry: 'flurry', wall: 'wall', hamstring: 'hamstring', demo: 'demoshout', fear: 'intimidate', deepwounds: 'deepwounds', revengeok: 'revenge', victory: 'victory' };
// Gear roles: which stats each kind of gear rolls
const STAT_NAME = { str: 'Strength', sta: 'Stamina', agi: 'Agility', armor: 'Armor', crit: 'Critical strike', hit: 'Hit', haste: 'Haste', dodge: 'Dodge', parry: 'Parry', block: 'Block chance', blockv: 'Block value' };
const PCT_STATS = ['crit', 'hit', 'haste', 'dodge', 'parry', 'block'];
const ROLE = { tank: { name: 'Tank', icon: '🛡️', color: '#6fb8ff', main: 'sta', secondary: ['dodge', 'parry', 'block'] }, dps: { name: 'Damage', icon: '⚔️', color: '#ff9a6a', main: 'str', secondary: ['crit', 'hit', 'haste'] } };
const ROLE_SUFFIX = { tank: { sta: 'of the Bulwark', dodge: 'of Evasion', parry: 'of the Sentinel', block: 'of the Wall' }, dps: { str: 'of the Bear', crit: 'of Slaying', hit: 'of Precision', haste: 'of Fury' } };
ITEM_NAMES.twohand = ['Greatsword', 'Greataxe', 'Warhammer', 'Claymore'];

// ===================== Zones =====================
// Everything above belongs to Thornvale unless it says otherwise; Emberreach adds its own areas, villagers, creatures and quests.
const ZONES = {
  thornvale: { name: 'Thornvale', levels: '1–10', town: 'town', spawn: [63, 88], arrive: [76.5, 86.5],
    look: { grass: '#5f9a3a', dirt: '#8c6e47', dead: '#6b6150', road: '#b09a74', mountain: '#6f6a5c', leaf: '#4f8030', autumn: 0.12, snow: true, fog: 0xcfdde8, skyTop: 0x6f9bd0, skyBot: 0xdfe7ee } },
  emberreach: { name: 'Emberreach', levels: '10–20', town: 'fort', spawn: [31.5, 88.5], arrive: [24, 89],
    look: { grass: '#8d9444', dirt: '#93704a', dead: '#5f5649', ash: '#5c5852', rift: '#4b3466', road: '#ab8f69', mountain: '#6f5a4d', leaf: '#7f8f36', autumn: 0.55, snow: false, fog: 0xdccbb4, skyTop: 0x8aa0c6, skyBot: 0xead6bb } },
};
const zoneOf = o => (o && o.zone) || 'thornvale';
for (const k in AREAS) AREAS[k].zone = AREAS[k].zone || 'thornvale';
for (const k in NPCS) NPCS[k].zone = NPCS[k].zone || 'thornvale';

Object.assign(AREAS, {
  fort:      { zone: 'emberreach', name: 'Fort Dawnwatch', x: 30, y: 84, r: 11, safe: true },
  ashfields: { zone: 'emberreach', name: 'The Ashfields', x: 60, y: 79, r: 13, spawns: [['cinderfox', 8, 10, 12], ['ashbull', 6, 11, 12]] },
  warcamp:   { zone: 'emberreach', name: 'Skarn Warcamp', x: 98, y: 82, r: 13, spawns: [['raider', 8, 12, 14], ['skullsplitter', 4, 13, 15], ['shaman', 3, 13, 15]], boss: ['gorrak', 16, 104, 80] },
  hollowmere: { zone: 'emberreach', name: 'Hollowmere Ruins', x: 34, y: 38, r: 12, spawns: [['shade', 8, 14, 16], ['wailer', 5, 15, 17]] },
  fungal:    { zone: 'emberreach', name: 'Fungal Hollow', x: 74, y: 44, r: 11, spawns: [['croaker', 8, 15, 17]], boss: ['mycelid', 17, 78, 40] },
  rift:      { zone: 'emberreach', name: 'The Ashen Rift', x: 103, y: 33, r: 13, spawns: [['fiend', 8, 17, 19], ['voidling', 5, 18, 19]] },
  peak:      { zone: 'emberreach', name: 'Cinder Peak', x: 110, y: 13, r: 6, boss: ['cindermaw', 20, 111, 12] },
  sootmere:  { zone: 'emberreach', name: 'Sootmere', x: 55, y: 58, r: 6 },
});
Object.assign(NPCS, {
  jory:   { name: 'Caravan Master Jory', title: 'Caravans to Emberreach', art: 'heroes/dune_0.webp', portrait: 'portraits/hero_dune_0.webp', x: 77.5, y: 84.5, role: 'travel', dest: 'emberreach', minLvl: 9, greet: 'The road east runs through ash and worse. My wagons leave whenever you are ready.' },
  hale:   { zone: 'emberreach', name: 'Commander Hale', title: 'Commander of Dawnwatch', art: 'heroes/iron_0.webp', portrait: 'portraits/hero_iron_0.webp', x: 30, y: 80.5, greet: 'Dawnwatch holds the line, barely. Every sword counts out here.' },
  vorna:  { zone: 'emberreach', name: 'Sergeant Vorna', title: 'Warrior Trainer', art: 'heroes/iron_1.webp', portrait: 'portraits/hero_iron_1.webp', x: 35.5, y: 86.5, role: 'trainer', greet: 'Bram sent you? Then let us see if he taught you anything.' },
  oswin:  { zone: 'emberreach', name: 'Quartermaster Oswin', title: 'Supplies', art: 'heroes/dwarf_1.webp', portrait: 'portraits/hero_dwarf_1.webp', x: 25.5, y: 87.5, role: 'vendor', greet: 'Bread, draughts and a fair price. The Skarn don\'t offer either.' },
  tobias: { zone: 'emberreach', name: 'Tobias Ashbrew', title: 'Innkeeper', art: 'heroes/dwarf_2.webp', portrait: 'portraits/hero_dwarf_2.webp', x: 25, y: 82.6, role: 'inn', greet: 'Welcome to the Last Ember. Sit, rest, the ale is mostly ale.' },
  mira:   { zone: 'emberreach', name: 'Scout Mira', title: 'Ranger of the Reach', art: 'heroes/sylvan_1.webp', portrait: 'portraits/hero_sylvan_1.webp', x: 38, y: 80, greet: 'I have walked every ridge in this valley. Most of them want you dead.' },
  elric:  { zone: 'emberreach', name: 'Brother Elric', title: 'Priest of the Dawn', art: 'heroes/grave_2.webp', portrait: 'portraits/hero_grave_2.webp', x: 33.5, y: 79.5, greet: 'The dead do not rest in Emberreach. Something keeps them awake.' },
  wynn:   { zone: 'emberreach', name: 'Caravan Master Wynn', title: 'Caravans to Thornvale', art: 'heroes/dune_1.webp', portrait: 'portraits/hero_dune_1.webp', x: 21.5, y: 88.5, role: 'travel', dest: 'thornvale', greet: 'Homesick for green fields? The wagons go back to Brightwater whenever you like.' },
});
Object.assign(MOBS, {
  cinderfox: { name: 'Cinder Fox', art: 'units/direwolver.webp', h: 1.3, hp: 42, hpL: 16, dmg: 4, dmgL: 1.6, speed: 4.4, aggro: 6, swing: 1.8, loot: 'beast' },
  ashbull:   { name: 'Ashhorn Bull', art: 'units/boar.webp', h: 1.6, hp: 52, hpL: 18, dmg: 4.5, dmgL: 1.7, speed: 3.8, aggro: 5, swing: 2.2, loot: 'beast' },
  raider:    { name: 'Skarn Raider', art: 'units/goblin.webp', h: 1.8, hp: 52, hpL: 18, dmg: 5, dmgL: 1.9, speed: 4.0, aggro: 7, swing: 2.0, loot: 'orc' },
  skullsplitter: { name: 'Skarn Skullsplitter', art: 'units/orcwarrior.webp', h: 2.0, hp: 58, hpL: 20, dmg: 5.5, dmgL: 2.0, speed: 3.8, aggro: 7, swing: 2.2, loot: 'orc' },
  shaman:    { name: 'Skarn Firecaller', art: 'units/shaman.webp', h: 1.9, hp: 46, hpL: 17, dmg: 6, dmgL: 2.1, speed: 3.8, aggro: 8, swing: 2.4, loot: 'orc' },
  gorrak:    { name: 'Warchief Gorrak', art: 'units/greattroll.webp', h: 3.0, hp: 200, hpL: 45, dmg: 9, dmgL: 3, speed: 3.8, aggro: 8, swing: 2.4, loot: 'orc', elite: true, enrage: 0.3 },
  shade:     { name: 'Restless Shade', art: 'units/spectre.webp', h: 1.9, hp: 48, hpL: 18, dmg: 5.5, dmgL: 2.0, speed: 3.8, aggro: 6, swing: 2.0, loot: 'undead' },
  wailer:    { name: 'Wailing Skull', art: 'units/wraith.webp', h: 1.9, hp: 44, hpL: 17, dmg: 6, dmgL: 2.2, speed: 4.2, aggro: 7, swing: 1.9, loot: 'undead' },
  croaker:   { name: 'Bog Croaker', art: 'units/necrophage.webp', h: 1.5, hp: 60, hpL: 20, dmg: 5.5, dmgL: 2.1, speed: 3.8, aggro: 6, swing: 2.0, loot: 'beast', poison: 0.25 },
  mycelid:   { name: 'The Mycelid King', art: 'units/woseshaman.webp', h: 3.0, hp: 240, hpL: 48, dmg: 9.5, dmgL: 3.1, speed: 3.2, aggro: 8, swing: 2.3, loot: 'fungal', elite: true, poison: 0.4 },
  fiend:     { name: 'Rift Fiend', art: 'units/scorcher.webp', h: 2.0, hp: 62, hpL: 21, dmg: 6, dmgL: 2.2, speed: 4.0, aggro: 7, swing: 2.0, loot: 'demon' },
  voidling:  { name: 'Voidling', art: 'units/darksorcerer.webp', h: 1.8, hp: 50, hpL: 19, dmg: 6.5, dmgL: 2.3, speed: 4.2, aggro: 8, swing: 1.8, loot: 'demon' },
  cindermaw: { name: 'Cindermaw the Ashen', art: 'units/dragon.webp', h: 4.0, hp: 320, hpL: 60, dmg: 12, dmgL: 3.6, speed: 3.4, aggro: 10, swing: 2.6, loot: 'demon', elite: true, enrage: 0.3 },
});
Object.assign(JUNK, {
  orc: [{ n: 'Skarn War Bead', v: 12 }, { n: 'Crude Totem', v: 9 }, { n: 'Bloodied Tusk', v: 11 }],
  undead: [{ n: 'Grave Dust', v: 8 }, { n: 'Tarnished Locket', v: 16 }, { n: 'Rotted Shroud', v: 6 }],
  demon: [{ n: 'Smouldering Horn', v: 14 }, { n: 'Pinch of Void Ash', v: 12 }],
  fungal: [{ n: 'Glowing Spore', v: 10 }, { n: 'Mycelid Cap', v: 13 }],
});
const ITEM_ADJ_HI = { 0: ['Scorched', 'Ashen'], 1: ['Frontier', 'Dawnwatch'], 2: ['Emberforged', 'Ashguard', 'Reachwarden\'s'], 3: ['Cinderborn', 'Dawnwatch Champion\'s', 'Skarnbane'], 4: ['Riftforged', 'Cindermaw'] };
Object.assign(QUESTS, {
  q20: { name: 'The Road East', giver: 'jory', turnin: 'hale', lvl: 9, xp: 600, gold: 10, kind: 'talk',
    text: 'Fort Dawnwatch in Emberreach is begging for swords. Ride east with my caravan and report to Commander Hale.', done: 'Thornvale sent us a fighter? About time.' },
  q21: { name: 'Ash and Ember', giver: 'hale', turnin: 'hale', lvl: 10, xp: 2600, gold: 50, kind: 'kill', mob: 'cinderfox', n: 10, reward: 'hands',
    text: 'Cinder foxes have grown bold in the Ashfields east of the fort. They tear at our supply wagons. Kill 10 of them.', done: 'The wagons roll easier already. Well fought.' },
  q22: { name: 'Horns for the Forge', giver: 'oswin', turnin: 'oswin', lvl: 11, xp: 2800, gold: 55, kind: 'collect', item: 'Ashhorn Horn', n: 6, mob: 'ashbull', chance: 0.6, reward: 'weapon',
    text: 'Ashhorn bull horn makes the best hilts on the frontier. Bring me 6 and I\'ll forge you something worth carrying.', done: 'Fine horns. As promised, take your pick.' },
  q23: { name: 'The Skarn Threat', giver: 'hale', turnin: 'hale', lvl: 12, xp: 3200, gold: 70, kind: 'kill', mob: 'raider', n: 10, req: ['q21'],
    text: 'The Skarn orcs have built a warcamp in the east. Their raiders hit our patrols daily. Cut down 10 Skarn Raiders.', done: 'That will rattle the warcamp. Good.' },
  q24: { name: 'Breaking Skulls', giver: 'vorna', turnin: 'vorna', lvl: 13, xp: 3400, gold: 75, kind: 'kill', mob: 'skullsplitter', n: 6, req: ['q23'], reward: 'chest',
    text: 'The Skullsplitters are the warcamp\'s veterans. Show them what a Thornvale warrior can do: six of them.', done: 'Hah! Bram trained you well. Take this armour; you have earned it.' },
  q25: { name: 'Silence the Firecallers', giver: 'mira', turnin: 'mira', lvl: 13, xp: 3400, gold: 75, kind: 'kill', mob: 'shaman', n: 5, req: ['q23'], reward: 'head',
    text: 'Skarn Firecallers bless every raid with fire. Without them the orcs lose their nerve. Kill 5.', done: 'The fires in the warcamp burn lower tonight.' },
  q26: { name: 'Warchief Gorrak', giver: 'hale', turnin: 'hale', lvl: 15, xp: 5200, gold: 150, kind: 'kill', mob: 'gorrak', n: 1, req: ['q24', 'q25'], reward: 'weapon',
    text: 'Warchief Gorrak leads the Skarn from the heart of the warcamp. He is huge and he is cruel. End him, and the warband breaks.', done: 'Gorrak is dead! Dawnwatch will sing of this.' },
  q27: { name: 'The Restless Dead', giver: 'elric', turnin: 'elric', lvl: 14, xp: 3600, gold: 80, kind: 'kill', mob: 'shade', n: 10, req: ['q21'], reward: 'legs',
    text: 'Shades wander the Hollowmere Ruins to the north. Give 10 of them the rest they cannot find themselves.', done: 'May the Dawn keep them. Something deeper still stirs, though.' },
  q28: { name: 'The Wailing Below', giver: 'elric', turnin: 'elric', lvl: 15, xp: 3800, gold: 85, kind: 'collect', item: 'Spectral Essence', n: 6, mob: 'wailer', chance: 0.55, req: ['q27'], reward: 'shield',
    text: 'The Wailing Skulls carry a cold essence. Bring me 6 so I can learn what binds them here.', done: 'Rift energy. The dead are being called by the Ashen Rift.' },
  q29: { name: 'Into Fungal Hollow', giver: 'mira', turnin: 'mira', lvl: 15, xp: 3800, gold: 85, kind: 'kill', mob: 'croaker', n: 10, req: ['q21'], reward: 'feet',
    text: 'Bog Croakers have spread out of Fungal Hollow, poisoning the water. Kill 10 of them. Watch their bite.', done: 'Good work. The hollow is still rotten at its heart, though.' },
  q30: { name: 'The Mycelid King', giver: 'mira', turnin: 'mira', lvl: 17, xp: 5600, gold: 180, kind: 'kill', mob: 'mycelid', n: 1, req: ['q29'], reward: 'chest',
    text: 'A great fungal king rules Fungal Hollow and spreads its spores across the Reach. Burn it out: slay the Mycelid King.', done: 'The spores are already thinning. You have saved the Reach\'s water.' },
  q31: { name: 'Shards of the Rift', giver: 'elric', turnin: 'elric', lvl: 17, xp: 4600, gold: 110, kind: 'node', item: 'Rift Shard', n: 6, area: 'rift', req: ['q28'], reward: 'hands',
    text: 'Gather 6 shards from the crystals around the Ashen Rift in the northeast. With them I can seal it.', done: 'These hum with power. I can work with this.' },
  q32: { name: 'Close the Rift', giver: 'hale', turnin: 'hale', lvl: 18, xp: 5200, gold: 140, kind: 'kill', mob: 'fiend', n: 10, req: ['q31'], reward: 'head',
    text: 'Rift Fiends pour out of the Ashen Rift while Elric works his seal. Hold them back: slay 10.', done: 'The seal holds. For now.' },
  q33: { name: 'Voidborn', giver: 'vorna', turnin: 'vorna', lvl: 18, xp: 5200, gold: 140, kind: 'kill', mob: 'voidling', n: 8, req: ['q32'], reward: 'legs',
    text: 'Voidlings slip out between the fiends. Fast, nasty, and they never stop coming. Kill 8.', done: 'You fight like a sergeant. Maybe better.' },
  q34: { name: 'Scout Cinder Peak', giver: 'mira', turnin: 'mira', lvl: 17, xp: 2400, gold: 60, kind: 'explore', area: 'peak', req: ['q30'],
    text: 'Something enormous circles Cinder Peak in the far northeast. Climb up and see what it is. Do not fight it alone.', done: 'A dragon. Gods help us.' },
  q35: { name: 'Cindermaw the Ashen', giver: 'hale', turnin: 'hale', lvl: 19, xp: 9000, gold: 400, kind: 'kill', mob: 'cindermaw', n: 1, req: ['q33', 'q34'], reward: 'weapon',
    text: 'The dragon Cindermaw feeds the Rift with fire. While it lives, Emberreach burns. Climb Cinder Peak and kill it.', done: 'The dragon is dead. Emberreach is free. You are a legend now, warrior.' },
});

// three bags of 32 slots, one array: gear, consumables (food, potions, elixirs), junk (grey items and vendor trash)
const BAG_N = 32;
const BAG_KINDS = [{ k: 'gear', name: 'Gear', icon: '⚔️' }, { k: 'cons', name: 'Consumables', icon: '🧪' }, { k: 'junk', name: 'Junk', icon: '🗑️' }];
const bagOf = it => it.cons ? 1 : it.junk || (it.slot && it.rarity === 0) ? 2 : 0;
// bigger bags, sold by every merchant: each one adds 4 slots (no longer sold: every hero now carries three full bags)
const BAG_UPGRADES = [
  { name: 'Linen Pouch', slots: 20, price: 40 }, { name: 'Traveler\'s Pack', slots: 24, price: 150 },
  { name: 'Frontier Rucksack', slots: 28, price: 400 }, { name: 'Skarnhide Haversack', slots: 32, price: 900 },
];
ICON_ART.add('bag');

// ===================== Dungeons =====================
// Instanced caves: tougher monsters, two bosses each and much better loot. Entrances sit in the open zones.
const CAVE = (fog, extra = {}) => ({ cave: true, grass: '#4d463e', dirt: '#584b3d', dead: '#463f37', road: '#5f5446', mountain: '#2d2924', leaf: '#4f8030', autumn: 0, snow: false, fog, skyTop: 0x050403, skyBot: fog, fogNear: 18, fogFar: 55, ...extra });
Object.assign(ZONES, {
  hideout: { name: 'Redcap Hideout', levels: '5–8', lv: [5, 8], dungeon: true, parent: 'thornvale', entrance: [104, 61], arrive: [14, 54], exitAt: [10, 51], spawn: [14, 54],
    where: 'Thornvale · south-west of the Redcap Camp', bosses: ['skeev', 'varn'], blurb: 'The Redcaps hide their loot and their leader in the caves beneath their camp.',
    links: [['h_entry', 'h_tunnels'], ['h_tunnels', 'h_store'], ['h_tunnels', 'h_barracks'], ['h_barracks', 'h_hall']], look: CAVE(0x1a130d) },
  silkweb: { name: 'Silkweb Hollow', levels: '8–11', lv: [8, 11], dungeon: true, parent: 'thornvale', entrance: [67, 14], arrive: [12, 15], exitAt: [8, 11], spawn: [12, 15],
    where: 'Thornvale · the north-east edge of the Silkwood', bosses: ['broodkeeper', 'arachnis'], blurb: 'A cave choked with webs, where the spiders of the Silkwood are born.',
    links: [['s_entry', 's_nest'], ['s_nest', 's_larder'], ['s_nest', 's_deep'], ['s_deep', 's_throne']], look: CAVE(0x111611, { grass: '#4a4a40', mountain: '#272b24' }) },
  stronghold: { name: 'Skarn Stronghold', levels: '13–16', lv: [13, 16], dungeon: true, parent: 'emberreach', entrance: [107, 92], arrive: [14, 32], exitAt: [10, 29], spawn: [14, 32],
    where: 'Emberreach · south-east of the Skarn Warcamp', bosses: ['grok', 'zul'], blurb: 'The Skarn\'s fortress-cave, where their butcher and their high shaman rule.',
    links: [['k_entry', 'k_yard'], ['k_yard', 'k_pens'], ['k_yard', 'k_shrine'], ['k_shrine', 'k_throne'], ['k_pens', 'k_throne']], look: CAVE(0x1d0f0a, { grass: '#544438', mountain: '#2e231d' }) },
  sanctum: { name: 'The Ember Sanctum', levels: '18–20', lv: [18, 20], dungeon: true, parent: 'emberreach', entrance: [115, 33], arrive: [32, 54], exitAt: [32, 58], spawn: [32, 54],
    where: 'Emberreach · east of the Ashen Rift', bosses: ['ashra', 'warden'], blurb: 'An ancient sanctum swallowed by the Rift. Its burning heart feeds the demons above.',
    links: [['e_entry', 'e_hall'], ['e_hall', 'e_west'], ['e_hall', 'e_east'], ['e_west', 'e_heart'], ['e_east', 'e_heart']], look: CAVE(0x160d1d, { grass: '#463c4c', road: '#584a5e', mountain: '#241d2a' }) },
});
const DUNGEONS = Object.keys(ZONES).filter(k => ZONES[k].dungeon);
Object.assign(AREAS, {
  h_entry: { zone: 'hideout', name: 'Smugglers\' Tunnel', x: 12, y: 52, r: 5 },
  h_tunnels: { zone: 'hideout', name: 'The Tunnels', x: 26, y: 44, r: 6, spawns: [['thug', 3, 5, 6], ['cutter', 2, 5, 6]] },
  h_store: { zone: 'hideout', name: 'Stolen Stores', x: 44, y: 50, r: 6, spawns: [['cutter', 2, 6, 7], ['enforcer', 1, 6, 6]], boss: ['skeev', 7, 47, 52] },
  h_barracks: { zone: 'hideout', name: 'Barracks', x: 28, y: 24, r: 7, spawns: [['thug', 3, 6, 7], ['enforcer', 2, 6, 7]] },
  h_hall: { zone: 'hideout', name: 'Varn\'s Hall', x: 46, y: 16, r: 7, spawns: [['enforcer', 2, 7, 8]], boss: ['varn', 8, 48, 13] },
  s_entry: { zone: 'silkweb', name: 'Webbed Mouth', x: 10, y: 12, r: 5 },
  s_nest: { zone: 'silkweb', name: 'The Nest', x: 24, y: 22, r: 7, spawns: [['spider', 4, 8, 9], ['webspinner', 2, 8, 9]] },
  s_larder: { zone: 'silkweb', name: 'The Larder', x: 44, y: 16, r: 6, spawns: [['spider', 3, 9, 10]], boss: ['broodkeeper', 10, 47, 13] },
  s_deep: { zone: 'silkweb', name: 'Silken Deep', x: 26, y: 44, r: 7, spawns: [['webspinner', 3, 9, 10], ['spider', 2, 10, 10]] },
  s_throne: { zone: 'silkweb', name: 'Queen\'s Lair', x: 48, y: 48, r: 8, spawns: [['webspinner', 2, 10, 11]], boss: ['arachnis', 11, 51, 51] },
  k_entry: { zone: 'stronghold', name: 'Back Gate', x: 12, y: 30, r: 5 },
  k_yard: { zone: 'stronghold', name: 'War Yard', x: 28, y: 30, r: 7, spawns: [['raider', 3, 13, 14], ['skullsplitter', 2, 13, 14]] },
  k_pens: { zone: 'stronghold', name: 'The Pens', x: 28, y: 50, r: 6, spawns: [['skarnbrute', 2, 14, 14], ['raider', 2, 14, 14]], boss: ['grok', 15, 30, 53] },
  k_shrine: { zone: 'stronghold', name: 'Fire Shrine', x: 46, y: 18, r: 6, spawns: [['shaman', 3, 14, 15]] },
  k_throne: { zone: 'stronghold', name: 'Zul\'s Sanctum', x: 50, y: 40, r: 8, spawns: [['skarnbrute', 2, 15, 15], ['shaman', 1, 15, 15]], boss: ['zul', 16, 52, 42] },
  e_entry: { zone: 'sanctum', name: 'Rift Gate', x: 32, y: 56, r: 5 },
  e_hall: { zone: 'sanctum', name: 'Hall of Embers', x: 32, y: 40, r: 7, spawns: [['fiend', 3, 18, 19], ['shade', 2, 18, 18]] },
  e_west: { zone: 'sanctum', name: 'Void Gallery', x: 14, y: 26, r: 6, spawns: [['voidling', 3, 18, 19], ['wailer', 2, 18, 19]], boss: ['ashra', 19, 12, 22] },
  e_east: { zone: 'sanctum', name: 'Burning Cloister', x: 50, y: 26, r: 6, spawns: [['fiend', 3, 19, 19], ['voidling', 2, 19, 19]] },
  e_heart: { zone: 'sanctum', name: 'Heart of the Sanctum', x: 32, y: 12, r: 8, spawns: [['fiend', 2, 19, 20]], boss: ['warden', 20, 32, 9] },
});
Object.assign(MOBS, {
  enforcer: { name: 'Redcap Enforcer', art: 'units/berserker.webp', h: 2.2, hp: 70, hpL: 22, dmg: 6, dmgL: 2.1, speed: 3.8, aggro: 7, swing: 2.2, loot: 'humanoid' },
  skeev: { name: 'Quartermaster Skeev', art: 'units/duelist.webp', h: 2.2, hp: 150, hpL: 36, dmg: 7, dmgL: 2.4, speed: 4.0, aggro: 8, swing: 1.9, loot: 'humanoid', elite: true },
  varn: { name: 'Brigand Lord Varn', art: 'units/enforcer.webp', h: 2.6, hp: 190, hpL: 42, dmg: 8.5, dmgL: 2.8, speed: 3.8, aggro: 8, swing: 2.2, loot: 'humanoid', elite: true, enrage: 0.3 },
  webspinner: { name: 'Webspinner', art: 'units/drider.webp', h: 1.6, hp: 55, hpL: 19, dmg: 5.5, dmgL: 2.1, speed: 4.0, aggro: 7, swing: 2.0, loot: 'spider', poison: 0.3 },
  broodkeeper: { name: 'The Broodkeeper', art: 'units/spider.webp', h: 2.8, hp: 200, hpL: 42, dmg: 8.5, dmgL: 2.8, speed: 3.6, aggro: 8, swing: 2.2, loot: 'spider', elite: true, poison: 0.4 },
  arachnis: { name: 'Queen Arachnis', art: 'units/drider.webp', h: 3.4, hp: 240, hpL: 48, dmg: 9.5, dmgL: 3, speed: 3.4, aggro: 9, swing: 2.2, loot: 'spider', elite: true, poison: 0.45, webber: true },
  skarnbrute: { name: 'Skarn Brute', art: 'units/trollwarrior.webp', h: 2.4, hp: 75, hpL: 24, dmg: 6.5, dmgL: 2.3, speed: 3.6, aggro: 7, swing: 2.4, loot: 'orc' },
  grok: { name: 'Butcher Grok', art: 'units/greattroll.webp', h: 3.2, hp: 230, hpL: 48, dmg: 10, dmgL: 3.2, speed: 3.6, aggro: 9, swing: 2.4, loot: 'orc', elite: true, enrage: 0.3 },
  zul: { name: 'High Shaman Zul', art: 'units/shaman.webp', h: 2.8, hp: 210, hpL: 46, dmg: 10.5, dmgL: 3.3, speed: 3.6, aggro: 9, swing: 2.4, loot: 'orc', elite: true },
  ashra: { name: 'Voidcaller Ashra', art: 'units/darksorcerer.webp', h: 3.0, hp: 260, hpL: 52, dmg: 11, dmgL: 3.4, speed: 3.6, aggro: 9, swing: 2.2, loot: 'demon', elite: true },
  warden: { name: 'The Infernal Warden', art: 'units/inferno.webp', h: 3.8, hp: 330, hpL: 62, dmg: 12.5, dmgL: 3.7, speed: 3.4, aggro: 10, swing: 2.5, loot: 'demon', elite: true, enrage: 0.3 },
});
Object.assign(QUESTS, {
  q40: { name: 'Varn\'s Hideout', giver: 'tamsin', turnin: 'tamsin', lvl: 6, xp: 1400, gold: 60, kind: 'kill', mob: 'varn', n: 1, req: ['q5'], reward: 'chest',
    text: 'The Redcaps answer to Brigand Lord Varn, who hides in caves beneath their camp. Go in, cut through his men, and end him. Bring friends if you have any. You do not.', done: 'Varn is finished? The Redcaps are leaderless. Outstanding.' },
  q41: { name: 'Queen of the Silkweb', giver: 'maren', turnin: 'maren', lvl: 9, xp: 2600, gold: 90, kind: 'kill', mob: 'arachnis', n: 1, req: ['q8'], reward: 'weapon',
    text: 'The spiders keep coming because their queen still breeds in Silkweb Hollow, a cave at the edge of the Silkwood. Kill Queen Arachnis.', done: 'The Silkwood will grow quiet now. Thank you, warrior.' },
  q42: { name: 'Storm the Stronghold', giver: 'vorna', turnin: 'vorna', lvl: 14, xp: 5600, gold: 200, kind: 'kill', mob: 'zul', n: 1, req: ['q23'], reward: 'shield',
    text: 'Behind the warcamp the Skarn dug a stronghold into the rock. Their High Shaman Zul blesses every raid from inside. Break in and kill him.', done: 'Zul dead and the stronghold broken. You are a terror, warrior.' },
  q43: { name: 'The Ember Sanctum', giver: 'elric', turnin: 'elric', lvl: 18, xp: 9000, gold: 350, kind: 'kill', mob: 'warden', n: 1, req: ['q31'], reward: 'chest',
    text: 'Beneath the Rift lies the Ember Sanctum. Its Infernal Warden keeps the Rift burning. Descend and destroy it, and the Rift will finally close.', done: 'I felt it die. The Rift is cooling. The Dawn is with you.' },
});
// party members for dungeon groups (the Dungeon Finder fills the four other spots)
const ALLY_KIT = {
  guardian: { role: 'tank', title: 'Guardian', art: 'heroes/iron_2.webp', portrait: 'portraits/hero_iron_2.webp', hp0: 70, hpL: 58, dmg0: 5, dmgL: 2, swing: 2.0 },
  cleric: { role: 'healer', title: 'Cleric', art: 'heroes/dawn_2.webp', portrait: 'portraits/hero_dawn_2.webp', hp0: 45, hpL: 32, heal0: 12, healL: 5 },
  ranger: { role: 'dps', title: 'Ranger', art: 'heroes/sylvan_0.webp', portrait: 'portraits/hero_sylvan_0.webp', hp0: 45, hpL: 33, dmg0: 8, dmgL: 3, swing: 2.0, ranged: true },
  rogue: { role: 'dps', title: 'Rogue', art: 'heroes/dune_2.webp', portrait: 'portraits/hero_dune_2.webp', hp0: 48, hpL: 35, dmg0: 6, dmgL: 2.4, swing: 1.6 },
  mage: { role: 'dps', title: 'Mage', art: 'heroes/grave_0.webp', portrait: 'portraits/hero_grave_0.webp', hp0: 42, hpL: 30, dmg0: 9, dmgL: 3.3, swing: 2.2, ranged: true },
};
const ALLY_NAMES = { guardian: ['Brannoc', 'Hilde', 'Torvald', 'Maeve'], cleric: ['Sister Ilse', 'Father Oren', 'Lumi', 'Brother Ash'], ranger: ['Kael', 'Sylas', 'Faye', 'Rook'], rogue: ['Nix', 'Vesper', 'Dara', 'Quill'], mage: ['Corvin', 'Elowen', 'Thane', 'Isolde'] };
const ROLE_ICON = { tank: '🛡️', healer: '✚', heal: '✚', dps: '⚔️' };
const ROLE_LABEL = r => r === 'tank' ? 'Tank' : r === 'heal' || r === 'healer' ? 'Healer' : 'Damage';
Object.assign(ABILITIES, { taunt: { name: 'Taunt', icon: '😤', lvl: 3, cost: 0, cd: 8, range: 10, kind: 'taunt', offGcd: true, train: 30, desc: 'Force an enemy to attack you for 3 seconds and put you at the top of its threat. For holding enemies off your group.' } });
ICON_ART.add('taunt');
// signature skills each warrior tree grants as you invest in it: [skill, points needed in that tree]
const TREE_SKILLS = { bulwark: [['sunder', 1], ['chalshout', 5], ['shieldbash', 10]], weapons: [['overpower', 1], ['smash', 5], ['leap', 10]], fury: [['ragingblow', 1], ['onslaught', 5], ['enragedregen', 10]] };
Object.assign(ABILITIES, {
  sunder: { name: 'Sunder Armor', icon: '🪓', lvl: 1, cost: 12, cd: 0, range: 1.7, kind: 'sunder', talent: true, desc: 'Crack the enemy\'s armour: it takes 4% more damage from everyone per stack (up to 5), and you gain a lot of threat.' },
  shieldbash: { name: 'Shield Bash', icon: '🛡️', lvl: 1, cost: 15, cd: 8, range: 1.7, kind: 'shieldbash', talent: true, desc: 'Needs a shield. Bash the enemy for damage and extra threat, and raise your armour by 30% for 8 seconds.' },
  chalshout: { name: 'Challenging Shout', icon: '📢', lvl: 1, cost: 10, cd: 45, radius: 8, kind: 'chalshout', talent: true, desc: 'Every enemy within 8 yards must attack you for 4 seconds.' },
  overpower: { name: 'Overpower', icon: '⚡', lvl: 1, cost: 5, cd: 5, range: 1.7, kind: 'overpower', talent: true, desc: 'A lightning-fast strike for 125% weapon damage with +40% critical strike chance.' },
  smash: { name: 'Colossus Smash', icon: '🔨', lvl: 1, cost: 20, cd: 20, range: 1.7, kind: 'smash', talent: true, desc: 'Smash the target\'s defences: it takes 15% more damage from you for 6 seconds.' },
  leap: { name: 'Heroic Leap', icon: '🦘', lvl: 1, cost: 0, cd: 30, range: 15, minRange: 4, kind: 'leap', offGcd: true, talent: true, desc: 'Leap onto an enemy 4–15 yards away, striking every enemy where you land.' },
  ragingblow: { name: 'Raging Blow', icon: '💢', lvl: 1, cost: 10, cd: 6, range: 1.7, kind: 'ragingblow', talent: true, desc: 'Two fast strikes, each for 75% weapon damage.' },
  onslaught: { name: 'Onslaught', icon: '🌀', lvl: 1, cost: 30, cd: 15, range: 1.7, kind: 'onslaught', talent: true, desc: 'Four savage hits in a blur, each for 55% weapon damage.' },
  enragedregen: { name: 'Enraged Regeneration', icon: '💚', lvl: 1, cost: 15, cd: 60, kind: 'buff', buff: 'regen', offGcd: true, talent: true, desc: 'Heal 25% of your health over 4 seconds.' },
});
Object.assign(BUFFS, {
  sunder: { name: 'Sundered', icon: '🪓', dur: 20 }, bashed: { name: 'Shield Bash', icon: '🛡️', dur: 8 }, smash: { name: 'Smashed', icon: '🔨', dur: 6 },
  regen: { name: 'Enraged Regeneration', icon: '💚', dur: 4, hot: 0.0625, tick: 1 },
});
['sunder', 'shieldbash', 'chalshout', 'overpower', 'smash', 'leap', 'ragingblow', 'onslaught', 'enragedregen'].forEach(k => ICON_ART.add(k));
Object.assign(ICON_FOR_BUFF, { sunder: 'sunder', bashed: 'shieldbash', smash: 'smash', regen: 'enragedregen' });

// ===================== Classes: Ranger, Mage, Cleric =====================
// Their talents use simple effect lists (fx) so the engine can apply them without special cases:
// crit/hit/haste (+% chance), ap/sp/sta/int/agi (+% of that stat), dmg:{skill:+%}, cost:{skill:-n}, heal (+% healing), critDmg (+%), dot (+% dots), regen (+% resource)
CLASSES.warrior.roles = ['tank', 'dps']; CLASSES.warrior.model = 'warrior'; CLASSES.warrior.main = 'str';
Object.assign(CLASSES, {
  ranger: { name: 'Ranger', resource: 'focus', resMax: 100, base: { str: 8, agi: 14, sta: 12, int: 6 }, perLevel: { str: 1, agi: 2, sta: 1.6, int: 0.5 }, main: 'agi', range: 8, roles: ['dps'], model: 'ranger',
    sprite: 'heroes/sylvan_0.webp', portrait: 'portraits/hero_sylvan_0.webp', start: ['arcaneshot', 'steadyshot'], blurb: 'A deadly archer who strikes from range and keeps enemies at bay.' },
  mage: { name: 'Mage', resource: 'mana', resMax: 100, base: { str: 6, agi: 7, sta: 11, int: 15 }, perLevel: { str: 0.5, agi: 0.6, sta: 1.4, int: 2.2 }, main: 'int', range: 7, roles: ['dps'], model: 'wizard',
    sprite: 'heroes/grave_0.webp', portrait: 'portraits/hero_grave_0.webp', start: ['fireball', 'frostbolt'], blurb: 'A master of fire, frost and arcane power. Fragile, but devastating.' },
  cleric: { name: 'Cleric', resource: 'mana', resMax: 100, base: { str: 8, agi: 7, sta: 12, int: 14 }, perLevel: { str: 0.8, agi: 0.6, sta: 1.6, int: 2 }, main: 'int', range: 7, roles: ['heal', 'dps'], model: 'cleric',
    sprite: 'heroes/dawn_2.webp', portrait: 'portraits/hero_dawn_2.webp', start: ['smite', 'flashheal'], blurb: 'A healer of the Dawn who keeps the group alive, or wields shadow to destroy.' },
});
ROLE.heal = { name: 'Healer', icon: '✚', color: '#7dffa8', main: 'int', secondary: ['crit', 'haste', 'spirit'] };
Object.assign(STAT_NAME, { int: 'Intellect', spirit: 'Spirit' });
Object.assign(ROLE_SUFFIX, { heal: { int: 'of the Owl', crit: 'of Mending', haste: 'of Swiftness', spirit: 'of the Spring' } });
const CLASS_MAIN_SUFFIX = { agi: 'of the Falcon', int: 'of the Sage' };

const A_ = (cls, list) => { for (const [k, a] of Object.entries(list)) ABILITIES[k] = { cls, lvl: 1, cost: 0, cd: 0, ...a }; };
// ---- Ranger
A_('ranger', {
  arcaneshot: { name: 'Arcane Shot', icon: '🏹', cost: 20, range: 9, kind: 'shot', mult: 0.9, bonus: 6, perLvl: 2.2, fxk: 'arcane', desc: 'An instant shot infused with arcane energy.' },
  steadyshot: { name: 'Steady Shot', icon: '🎯', range: 9, kind: 'shot', cast: 1.4, mult: 1.1, bonus: 4, perLvl: 1.2, gain: 12, desc: 'A careful shot that restores 12 focus.' },
  huntersmark: { name: 'Hunter\'s Mark', icon: '🔺', lvl: 2, cost: 10, range: 12, kind: 'spell', debuff: 'mark', train: 20, desc: 'Mark the target: it takes 10% more damage from everyone for 30 seconds.' },
  serpent: { name: 'Serpent Sting', icon: '🐍', lvl: 4, cost: 15, range: 9, kind: 'spell', dot: 'sting', train: 60, desc: 'Poison the target for nature damage over 15 seconds.' },
  disengage: { name: 'Disengage', icon: '↗️', lvl: 6, cd: 16, kind: 'disengage', offGcd: true, train: 150, desc: 'Leap back 6 yards, away from your target.' },
  concussive: { name: 'Concussive Shot', icon: '💫', lvl: 8, cost: 10, cd: 10, range: 9, kind: 'shot', mult: 0.3, bonus: 2, perLvl: 0.5, debuff: 'concuss', train: 300, desc: 'Daze the target, slowing it by 50% for 6 seconds.' },
  multishot: { name: 'Multi-Shot', icon: '🎇', lvl: 10, cost: 30, cd: 8, range: 9, kind: 'shot', mult: 0.7, bonus: 4, perLvl: 1.5, multi: 3, train: 500, desc: 'Hit your target and up to 3 enemies near it.' },
  aspect: { name: 'Aspect of the Hawk', icon: '🦅', lvl: 12, cost: 10, kind: 'buff', buff: 'hawk', train: 700, desc: 'Increase your attack power by 15% for 10 minutes.' },
  volley: { name: 'Volley', icon: '🌧️', lvl: 14, cost: 40, cd: 15, range: 10, kind: 'shot', mult: 0.6, bonus: 6, perLvl: 1.5, aoeAt: 3.5, debuff: 'slow', train: 900, desc: 'Rain arrows on an area around your target, damaging and slowing every enemy there.' },
  feign: { name: 'Feign Death', icon: '💀', lvl: 16, cd: 30, kind: 'feign', offGcd: true, train: 1100, desc: 'Pretend to die: enemies lose interest in you.' },
  rapidfire: { name: 'Rapid Fire', icon: '⚡', lvl: 18, cd: 120, kind: 'buff', buff: 'rapid', offGcd: true, train: 1400, desc: 'Shoot 40% faster for 12 seconds.' },
  killshot: { name: 'Kill Shot', icon: '☠️', lvl: 20, cost: 10, cd: 10, range: 9, kind: 'shot', mult: 2.2, bonus: 20, perLvl: 3, below20: true, train: 2000, desc: 'A finishing shot, only on enemies below 20% health.' },
  aimedshot: { name: 'Aimed Shot', icon: '🎯', cost: 25, cd: 8, range: 10, kind: 'shot', cast: 2.0, mult: 2.4, bonus: 10, perLvl: 3, talent: true, desc: 'A powerful aimed shot for 240% weapon damage.' },
  chimera: { name: 'Chimera Shot', icon: '🐉', cost: 30, cd: 10, range: 9, kind: 'shot', mult: 1.6, bonus: 8, perLvl: 2.5, dot: 'sting', talent: true, desc: 'A shot that also refreshes Serpent Sting on the target.' },
  wingclip: { name: 'Wing Clip', icon: '🪶', cost: 15, range: 2, kind: 'shot', mult: 0.6, bonus: 3, perLvl: 1, debuff: 'root', talent: true, desc: 'A close-range strike that roots the target for 4 seconds.' },
  explosive: { name: 'Explosive Shot', icon: '💥', cost: 30, cd: 6, range: 9, kind: 'shot', mult: 1.2, bonus: 8, perLvl: 2, aoeAt: 2.2, talent: true, desc: 'A shot that explodes, hitting enemies around the target.' },
  thorns: { name: 'Thornlash', icon: '🌿', cost: 20, cd: 8, range: 9, kind: 'spell', bonus: 10, perLvl: 3, apc: 0.5, dot: 'thorns', fxk: 'nature', talent: true, desc: 'Lash the target with thorns for nature damage plus more over time.' },
  callwild: { name: 'Call of the Wild', icon: '🐺', cd: 120, kind: 'buff', buff: 'wild', offGcd: true, talent: true, desc: 'Attack power +25% and focus regeneration doubled for 15 seconds.' },
  // signature skills
  piercing: { name: 'Piercing Shot', icon: '🎯', cost: 20, cd: 8, range: 10, kind: 'shot', mult: 1.4, bonus: 6, perLvl: 2, critBonus: 0.3, talent: true, desc: 'A shot with +30% critical strike chance.' },
  barrage: { name: 'Barrage', icon: '🎆', cost: 35, cd: 15, range: 9, kind: 'shot', mult: 0.5, bonus: 3, perLvl: 1, multi: 5, hits: 2, talent: true, desc: 'Two quick volleys at your target and up to 5 nearby enemies.' },
  trueshot: { name: 'Trueshot', icon: '🌟', cd: 120, kind: 'buff', buff: 'trueshot', offGcd: true, talent: true, desc: '+30% critical strike chance for 12 seconds.' },
  snaptrap: { name: 'Snap Trap', icon: '🪤', cost: 15, cd: 20, range: 9, kind: 'shot', mult: 0.4, bonus: 4, perLvl: 1, debuff: 'trapped', talent: true, desc: 'Snare the target in place for 6 seconds.' },
  flanking: { name: 'Flanking Strike', icon: '🗡️', cost: 20, cd: 6, range: 2.2, kind: 'shot', mult: 1.5, bonus: 6, perLvl: 2, gain: 10, talent: true, desc: 'A swift close-range strike that restores 10 focus.' },
  survivor: { name: 'Survival Instincts', icon: '🛡️', cd: 90, kind: 'buff', buff: 'survival', offGcd: true, talent: true, desc: 'Take 40% less damage for 8 seconds.' },
  natureswrath: { name: 'Nature\'s Wrath', icon: '🍃', cost: 25, cd: 10, range: 9, kind: 'spell', bonus: 14, perLvl: 4, apc: 0.7, fxk: 'nature', talent: true, desc: 'Strike the target with the fury of the wild.' },
  bramble: { name: 'Bramble Field', icon: '🌾', cost: 35, cd: 18, range: 9, kind: 'spell', bonus: 8, perLvl: 2.5, apc: 0.4, aoeAt: 3.2, debuff: 'slow', fxk: 'nature', talent: true, desc: 'Thorny brambles burst around the target, damaging and slowing.' },
  mending: { name: 'Wild Mending', icon: '💚', cd: 45, kind: 'heal', bonus: 20, perLvl: 6, apc: 0.6, self: true, talent: true, desc: 'Heal yourself with the strength of the wild.' },
});
// ---- Mage
A_('mage', {
  fireball: { name: 'Fireball', icon: '🔥', cost: 12, range: 9, kind: 'spell', cast: 2.0, bonus: 10, perLvl: 3.6, spc: 0.5, dot: 'burn', fxk: 'fire', desc: 'Hurl a fireball that also burns the target.' },
  frostbolt: { name: 'Frostbolt', icon: '❄️', cost: 10, range: 9, kind: 'spell', cast: 1.8, bonus: 8, perLvl: 3, spc: 0.42, debuff: 'chill', fxk: 'frost', desc: 'A bolt of frost that slows the target by 40%.' },
  arcanemissiles: { name: 'Arcane Missiles', icon: '✨', lvl: 2, cost: 15, range: 9, kind: 'spell', bonus: 4, perLvl: 1.4, spc: 0.2, hits: 3, fxk: 'arcane', train: 20, desc: 'Three instant arcane missiles.' },
  frostnova: { name: 'Frost Nova', icon: '🧊', lvl: 4, cost: 15, cd: 20, kind: 'spell', bonus: 4, perLvl: 1.2, spc: 0.15, aoeSelf: 3.2, debuff: 'root', fxk: 'frost', train: 60, desc: 'Freeze every enemy around you in place for 4 seconds.' },
  blink: { name: 'Blink', icon: '💨', lvl: 6, cost: 8, cd: 15, kind: 'blink', offGcd: true, train: 150, desc: 'Teleport 7 yards in the direction you are moving (or away from your target).' },
  polymorph: { name: 'Polymorph', icon: '🐑', lvl: 8, cost: 12, cd: 0, range: 9, kind: 'spell', cast: 1.5, debuff: 'poly', fxk: 'arcane', train: 300, desc: 'Turn an enemy into a harmless sheep for 10 seconds. Damage breaks it.' },
  arcaneintellect: { name: 'Arcane Intellect', icon: '🧠', lvl: 10, cost: 10, kind: 'buff', buff: 'intellect', train: 500, desc: '+15% Intellect for 30 minutes.' },
  flamestrike: { name: 'Flamestrike', icon: '🌋', lvl: 12, cost: 30, cd: 10, range: 9, kind: 'spell', cast: 2.0, bonus: 12, perLvl: 3, spc: 0.4, aoeAt: 3.2, fxk: 'fire', train: 700, desc: 'Engulf an area around your target in flames.' },
  conecold: { name: 'Cone of Cold', icon: '🌨️', lvl: 14, cost: 25, cd: 10, kind: 'spell', bonus: 10, perLvl: 2.5, spc: 0.3, aoeSelf: 4, debuff: 'chill', fxk: 'frost', train: 900, desc: 'Blast nearby enemies with cold, damaging and slowing them.' },
  evocation: { name: 'Evocation', icon: '🔮', lvl: 16, cd: 120, kind: 'manaregen', offGcd: true, train: 1100, desc: 'Restore 50% of your mana.' },
  iceblock: { name: 'Ice Block', icon: '🧊', lvl: 18, cd: 180, kind: 'buff', buff: 'iceblock', offGcd: true, train: 1400, desc: 'Encase yourself in ice: you take no damage for 6 seconds.' },
  pyroblast: { name: 'Pyroblast', icon: '☄️', lvl: 20, cost: 30, cd: 12, range: 10, kind: 'spell', cast: 3.0, bonus: 30, perLvl: 6, spc: 1.0, dot: 'burn', fxk: 'fire', train: 2000, desc: 'A massive fireball that burns for more.' },
  combustion: { name: 'Combustion', icon: '💥', cd: 90, kind: 'buff', buff: 'combust', offGcd: true, talent: true, desc: '+40% critical strike chance with spells for 10 seconds.' },
  livingbomb: { name: 'Living Bomb', icon: '💣', cost: 18, cd: 6, range: 9, kind: 'spell', bonus: 6, perLvl: 2, spc: 0.3, dot: 'bomb', aoeAt: 2.5, fxk: 'fire', talent: true, desc: 'The target burns, and fire bursts onto enemies around it.' },
  icelance: { name: 'Ice Lance', icon: '🔱', cost: 8, range: 9, kind: 'spell', bonus: 8, perLvl: 2.2, spc: 0.3, frozenBonus: 2, fxk: 'frost', talent: true, desc: 'An instant shard of ice. Triple damage against frozen or slowed enemies.' },
  icybarrier: { name: 'Ice Barrier', icon: '🛡️', cost: 15, cd: 25, kind: 'heal', shield: 1, bonus: 30, perLvl: 8, spc: 0.8, self: true, talent: true, desc: 'A barrier of ice absorbs damage for 30 seconds.' },
  arcanepower: { name: 'Arcane Power', icon: '🌀', cd: 90, kind: 'buff', buff: 'arcpower', offGcd: true, talent: true, desc: 'Spells deal 30% more damage for 15 seconds.' },
  arcanebarrage: { name: 'Arcane Barrage', icon: '💠', cost: 20, cd: 4, range: 9, kind: 'spell', bonus: 14, perLvl: 3.5, spc: 0.5, multi: 2, fxk: 'arcane', talent: true, desc: 'Arcane bolts hit your target and 2 enemies near it.' },
  scorch: { name: 'Scorch', icon: '🔥', cost: 10, range: 9, kind: 'spell', cast: 1.0, bonus: 8, perLvl: 2.4, spc: 0.32, fxk: 'fire', talent: true, desc: 'A quick burst of flame.' },
  dragonbreath: { name: 'Dragon\'s Breath', icon: '🐲', cost: 25, cd: 20, kind: 'spell', bonus: 12, perLvl: 3, spc: 0.4, aoeSelf: 4, debuff: 'poly', fxk: 'fire', talent: true, desc: 'Breathe fire on nearby enemies, disorienting them (damage breaks it).' },
  meteor: { name: 'Meteor', icon: '☄️', cost: 40, cd: 30, range: 10, kind: 'spell', cast: 1.5, bonus: 30, perLvl: 6, spc: 0.9, aoeAt: 3.5, fxk: 'fire', talent: true, desc: 'Call down a meteor on your target and everything around it.' },
  blizzard: { name: 'Blizzard', icon: '❄️', cost: 35, cd: 15, range: 10, kind: 'spell', bonus: 10, perLvl: 2.6, spc: 0.4, aoeAt: 3.5, hits: 2, debuff: 'chill', fxk: 'frost', talent: true, desc: 'Ice shards pelt an area twice, slowing enemies.' },
  frozenorb: { name: 'Frozen Orb', icon: '🔵', cost: 25, cd: 20, range: 9, kind: 'spell', bonus: 16, perLvl: 4, spc: 0.5, multi: 4, debuff: 'chill', fxk: 'frost', talent: true, desc: 'An orb of frost strikes your target and up to 4 more.' },
  deepfreeze: { name: 'Deep Freeze', icon: '🥶', cost: 15, cd: 25, range: 9, kind: 'spell', bonus: 18, perLvl: 4, spc: 0.5, stun: 4, fxk: 'frost', talent: true, desc: 'Freeze the target solid, stunning it for 4 seconds.' },
  slow: { name: 'Slow', icon: '🐢', cost: 8, range: 9, kind: 'spell', debuff: 'chill', fxk: 'arcane', talent: true, desc: 'Slow the target\'s movement by 40%.' },
  presence: { name: 'Presence of Mind', icon: '⏳', cd: 60, kind: 'buff', buff: 'presence', offGcd: true, talent: true, desc: 'Your next spell is instant.' },
  supernova: { name: 'Supernova', icon: '🌟', cost: 30, cd: 20, kind: 'spell', bonus: 18, perLvl: 4, spc: 0.55, aoeSelf: 4.5, fxk: 'arcane', talent: true, desc: 'An arcane burst blasts every enemy around you.' },
});
// ---- Cleric
A_('cleric', {
  smite: { name: 'Smite', icon: '☀️', cost: 8, range: 9, kind: 'spell', cast: 1.8, bonus: 9, perLvl: 3, spc: 0.42, fxk: 'holy', desc: 'Smite an enemy with holy light.' },
  flashheal: { name: 'Flash Heal', icon: '✨', cost: 14, range: 10, kind: 'heal', cast: 1.5, bonus: 20, perLvl: 6, spc: 0.8, desc: 'A fast heal on your friendly target (tap a party frame), or yourself.' },
  renew: { name: 'Renew', icon: '🌿', lvl: 2, cost: 12, range: 10, kind: 'heal', hot: 'renew', bonus: 30, perLvl: 9, spc: 0.9, train: 20, desc: 'Heal your target over 12 seconds.' },
  shieldp: { name: 'Power Word: Shield', icon: '🔆', lvl: 4, cost: 15, cd: 6, range: 10, kind: 'heal', shield: 1, bonus: 25, perLvl: 7, spc: 0.8, train: 60, desc: 'Shield your target, absorbing damage for 30 seconds.' },
  purify: { name: 'Purify', icon: '💧', lvl: 6, cost: 8, range: 10, kind: 'heal', cleanse: true, train: 150, desc: 'Remove poisons, slows and harmful effects from your target.' },
  swpain: { name: 'Shadow Word: Pain', icon: '🌑', lvl: 6, cost: 12, range: 9, kind: 'spell', dot: 'swp', fxk: 'shadow', train: 150, desc: 'Shadow damage over 18 seconds.' },
  fortitude: { name: 'Word of Fortitude', icon: '💪', lvl: 8, cost: 15, kind: 'partybuff', buff: 'fortitude', train: 300, desc: 'Grant your whole group +15% Stamina for 30 minutes.' },
  greaterheal: { name: 'Greater Heal', icon: '💛', lvl: 10, cost: 25, range: 10, kind: 'heal', cast: 2.5, bonus: 45, perLvl: 12, spc: 1.4, train: 500, desc: 'A slow, very large heal.' },
  prayer: { name: 'Prayer of Healing', icon: '🙏', lvl: 12, cost: 35, range: 10, kind: 'heal', cast: 2.5, group: 12, bonus: 20, perLvl: 6, spc: 0.7, train: 700, desc: 'Heal your whole group.' },
  holynova: { name: 'Holy Nova', icon: '💫', lvl: 14, cost: 25, cd: 6, kind: 'spell', bonus: 8, perLvl: 2, spc: 0.25, aoeSelf: 4, novaHeal: true, fxk: 'holy', train: 900, desc: 'Burst of light: damages nearby enemies and heals nearby allies.' },
  fade: { name: 'Fade', icon: '👻', lvl: 16, cd: 30, kind: 'feign', offGcd: true, train: 1100, desc: 'Fade from enemies\' minds, losing their attention.' },
  guardian: { name: 'Guardian Spirit', icon: '👼', lvl: 18, cost: 15, cd: 120, range: 10, kind: 'heal', bonus: 0, buffOn: 'guardian', train: 1400, desc: 'Your target takes 40% less damage for 10 seconds.' },
  divinehymn: { name: 'Divine Hymn', icon: '🎶', lvl: 20, cost: 40, cd: 180, kind: 'heal', group: 15, bonus: 60, perLvl: 15, spc: 1.6, train: 2000, desc: 'A hymn that greatly heals your whole group.' },
  circle: { name: 'Circle of Healing', icon: '⭕', cost: 25, cd: 8, kind: 'heal', group: 10, bonus: 18, perLvl: 5, spc: 0.6, talent: true, desc: 'An instant heal on your whole group.' },
  holyword: { name: 'Holy Word: Serenity', icon: '🕊️', cost: 20, cd: 30, range: 10, kind: 'heal', bonus: 60, perLvl: 14, spc: 1.6, talent: true, desc: 'An instant, very large heal.' },
  penance: { name: 'Penance', icon: '🔆', cost: 16, cd: 8, range: 10, kind: 'heal', bonus: 15, perLvl: 4, spc: 0.5, hits: 3, talent: true, desc: 'Three bursts of healing on your target.' },
  painsupp: { name: 'Pain Suppression', icon: '🛡️', cost: 10, cd: 90, range: 10, kind: 'heal', bonus: 0, buffOn: 'painsupp', talent: true, desc: 'Your target takes 50% less damage for 8 seconds.' },
  mindblast: { name: 'Mind Blast', icon: '🧠', cost: 15, cd: 6, range: 9, kind: 'spell', cast: 1.5, bonus: 16, perLvl: 4, spc: 0.65, fxk: 'shadow', talent: true, desc: 'A blast of shadow to the mind.' },
  shadowform: { name: 'Shadowform', icon: '🌒', cd: 10, kind: 'buff', buff: 'shadowform', talent: true, desc: 'Shadow spells deal 25% more damage and you take 15% less, but you cannot heal others. Lasts 30 minutes.' },
  // signature skills
  lightwell: { name: 'Lightwell Burst', icon: '🌞', cost: 30, cd: 20, kind: 'heal', group: 12, hot: 'renew', bonus: 15, perLvl: 4, spc: 0.5, talent: true, desc: 'Renew your whole group at once.' },
  sanctify: { name: 'Sanctify', icon: '⛪', cost: 20, cd: 15, range: 10, kind: 'heal', bonus: 30, perLvl: 8, spc: 1.0, cleanse: true, talent: true, desc: 'Heal and cleanse your target in one prayer.' },
  apotheosis: { name: 'Apotheosis', icon: '😇', cd: 120, kind: 'buff', buff: 'apotheosis', offGcd: true, talent: true, desc: 'Healing +40% and spells cost half for 15 seconds.' },
  radiance: { name: 'Radiance', icon: '🔆', cost: 30, cd: 15, kind: 'heal', group: 12, shield: 1, bonus: 15, perLvl: 4, spc: 0.5, talent: true, desc: 'Shield your whole group.' },
  smitefury: { name: 'Holy Fire', icon: '🔥', cost: 15, cd: 8, range: 9, kind: 'spell', bonus: 14, perLvl: 4, spc: 0.55, dot: 'holyfire', fxk: 'holy', talent: true, desc: 'Burn the target with holy fire, plus more over time.' },
  barrier: { name: 'Power Word: Barrier', icon: '🏛️', cost: 30, cd: 90, kind: 'partybuff', buff: 'barrier', talent: true, desc: 'Your whole group takes 25% less damage for 10 seconds.' },
  vampiric: { name: 'Vampiric Touch', icon: '🧛', cost: 15, range: 9, kind: 'spell', dot: 'vamp', fxk: 'shadow', talent: true, desc: 'Shadow damage over time; you heal for part of it.' },
  mindsear: { name: 'Mind Sear', icon: '🌀', cost: 30, cd: 10, range: 9, kind: 'spell', bonus: 10, perLvl: 3, spc: 0.4, aoeAt: 3.5, hits: 2, fxk: 'shadow', talent: true, desc: 'Sear the minds of your target and everything around it, twice.' },
  voidform: { name: 'Void Eruption', icon: '🌌', cost: 25, cd: 60, kind: 'spell', bonus: 24, perLvl: 5, spc: 0.8, aoeSelf: 5, fxk: 'shadow', talent: true, desc: 'Erupt with void energy, blasting everything around you.' },
});
Object.assign(BUFFS, {
  mark: { name: 'Hunter\'s Mark', icon: '🔺', dur: 30, taken: 1.1 }, sting: { name: 'Serpent Sting', icon: '🐍', dur: 15, tick: 3, dmg: l => 6 + l * 3 }, concuss: { name: 'Dazed', icon: '💫', dur: 6, speed: 0.5 },
  root: { name: 'Rooted', icon: '🧊', dur: 4, speed: 0.02 }, trapped: { name: 'Trapped', icon: '🪤', dur: 6, speed: 0.02 }, hawk: { name: 'Aspect of the Hawk', icon: '🦅', dur: 600, apMult: 0.15 },
  rapid: { name: 'Rapid Fire', icon: '⚡', dur: 12, hasteAdd: 0.4 }, wild: { name: 'Call of the Wild', icon: '🐺', dur: 15, apMult: 0.25, regenMult: 2 }, trueshot: { name: 'Trueshot', icon: '🌟', dur: 12, critAdd: 0.3 },
  survival: { name: 'Survival Instincts', icon: '🛡️', dur: 8, dmgTaken: 0.6 }, thorns: { name: 'Thornlash', icon: '🌿', dur: 9, tick: 3, dmg: l => 5 + l * 2.5 },
  burn: { name: 'Burning', icon: '🔥', dur: 6, tick: 2, dmg: l => 3 + l * 1.6 }, chill: { name: 'Chilled', icon: '❄️', dur: 6, speed: 0.6 }, poly: { name: 'Polymorphed', icon: '🐑', dur: 10 },
  intellect: { name: 'Arcane Intellect', icon: '🧠', dur: 1800, intMult: 0.15 }, iceblock: { name: 'Ice Block', icon: '🧊', dur: 6, dmgTaken: 0 }, combust: { name: 'Combustion', icon: '💥', dur: 10, critAdd: 0.4 },
  bomb: { name: 'Living Bomb', icon: '💣', dur: 9, tick: 3, dmg: l => 5 + l * 2.2 }, arcpower: { name: 'Arcane Power', icon: '🌀', dur: 15, spellDmg: 1.3 }, presence: { name: 'Presence of Mind', icon: '⏳', dur: 30 },
  absorb: { name: 'Shielded', icon: '🔆', dur: 30 }, renew: { name: 'Renew', icon: '🌿', dur: 12, tick: 3 }, swp: { name: 'Shadow Word: Pain', icon: '🌑', dur: 18, tick: 3, dmg: l => 6 + l * 2.8 },
  fortitude: { name: 'Word of Fortitude', icon: '💪', dur: 1800, staMult: 0.15 }, guardian: { name: 'Guardian Spirit', icon: '👼', dur: 10, dmgTaken: 0.6 }, painsupp: { name: 'Pain Suppression', icon: '🛡️', dur: 8, dmgTaken: 0.5 },
  shadowform: { name: 'Shadowform', icon: '🌒', dur: 1800, dmgTaken: 0.85, spellDmg: 1.25 }, apotheosis: { name: 'Apotheosis', icon: '😇', dur: 15, healMult: 1.4 }, holyfire: { name: 'Holy Fire', icon: '🔥', dur: 9, tick: 3, dmg: l => 5 + l * 2.4 },
  barrier: { name: 'Power Word: Barrier', icon: '🏛️', dur: 10, dmgTaken: 0.75 }, vamp: { name: 'Vampiric Touch', icon: '🧛', dur: 15, tick: 3, dmg: l => 7 + l * 3, leech: 0.4 },
});
const tl = (id, tier, name, icon, max, fx, desc, ability) => ({ id, tier, name, icon, max, fx, desc: typeof desc === 'function' ? desc : r => desc.replace(/\{(\d+(?:\.\d+)?)\}/g, (m, n) => String(Math.round(+n * r * 10) / 10)), ability });
const CLASS_TREES = {
  warrior: TREES,
  ranger: {
    marksman: { name: 'Marksmanship', role: 'dps', icon: '🎯', desc: 'Damage: precise, powerful shots from far away.', talents: [
      tl('lethalshots', 1, 'Lethal Shots', '🎯', 3, { crit: 1 }, '+{1}% critical strike chance.'), tl('impsteady', 1, 'Improved Steady Shot', '🎯', 2, { dmg: { steadyshot: 10 } }, 'Steady Shot deals {10}% more damage.'),
      tl('mortalshots', 2, 'Mortal Shots', '☠️', 3, { critDmg: 12 }, 'Critical strikes deal {12}% more damage.'), tl('carefulaim', 2, 'Careful Aim', '🔍', 2, { ap: 4 }, '+{4}% attack power.'),
      tl('aimed', 3, 'Aimed Shot', '🎯', 1, {}, () => 'Ability: a powerful aimed shot for 240% weapon damage.', 'aimedshot'), tl('trueshotaura', 4, 'Trueshot Aura', '🌟', 2, { ap: 5, hit: 1 }, '+{5}% attack power and +{1}% hit.'),
      tl('chimeratal', 5, 'Chimera Shot', '🐉', 1, {}, () => 'Ability: a strong shot that also refreshes Serpent Sting.', 'chimera'), tl('readiness', 6, 'Master Marksman', '🏹', 1, { crit: 4, dmg: { aimedshot: 20 } }, () => '+4% critical strike chance; Aimed Shot deals 20% more damage.') ] },
    survival: { name: 'Survival', role: 'dps', icon: '🪤', desc: 'Damage: traps, explosives and close-range skill.', talents: [
      tl('toughhide', 1, 'Tough Hide', '🛡️', 3, { sta: 4 }, '+{4}% Stamina.'), tl('lightningreflex', 1, 'Lightning Reflexes', '⚡', 3, { agi: 3 }, '+{3}% Agility.'),
      tl('wingcliptal', 2, 'Wing Clip', '🪶', 1, {}, () => 'Ability: a close-range strike that roots the target.', 'wingclip'), tl('savagestrikes', 2, 'Savage Strikes', '🗡️', 2, { dmg: { arcaneshot: 10, multishot: 10 } }, 'Arcane Shot and Multi-Shot deal {10}% more damage.'),
      tl('surefooted', 3, 'Surefooted', '🦶', 2, { hit: 1, haste: 2 }, '+{1}% hit and +{2}% haste.'), tl('explosivetal', 4, 'Explosive Shot', '💥', 1, {}, () => 'Ability: a shot that explodes around the target.', 'explosive'),
      tl('killerinstinct', 5, 'Killer Instinct', '🐾', 3, { crit: 1.5 }, '+{1.5}% critical strike chance.'), tl('wyvern', 6, 'Expert Survivalist', '🏕️', 1, { sta: 8, dmg: { explosive: 25 } }, () => '+8% Stamina; Explosive Shot deals 25% more damage.') ] },
    wild: { name: 'Wildcraft', role: 'dps', icon: '🌿', desc: 'Damage: thorns, nature magic and the call of the wild.', talents: [
      tl('naturesgrasp', 1, 'Nature\'s Touch', '🌿', 3, { dot: 10 }, 'Damage over time effects deal {10}% more damage.'), tl('focusedfire', 1, 'Focused Fire', '🔥', 2, { regen: 10 }, '+{10}% focus regeneration.'),
      tl('thornstal', 2, 'Thornlash', '🌿', 1, {}, () => 'Ability: thorns lash the target for nature damage and more over time.', 'thorns'), tl('ferocity', 2, 'Ferocity', '🐺', 3, { crit: 1 }, '+{1}% critical strike chance.'),
      tl('animalspirit', 3, 'Animal Spirit', '🦌', 2, { ap: 5 }, '+{5}% attack power.'), tl('callwildtal', 4, 'Call of the Wild', '🐺', 1, {}, () => 'Ability: +25% attack power and double focus regeneration for 15 seconds.', 'callwild'),
      tl('serpentspread', 5, 'Serpent\'s Bite', '🐍', 2, { dmg: { serpent: 30, thorns: 20 } }, 'Serpent Sting deals {30}% and Thornlash {20}% more damage.'), tl('wildheart', 6, 'Heart of the Wild', '💚', 1, { ap: 8, sta: 5 }, () => '+8% attack power and +5% Stamina.') ] },
  },
  mage: {
    fire: { name: 'Fire', role: 'dps', icon: '🔥', desc: 'Damage: huge fireballs, burning and explosive critical strikes.', talents: [
      tl('impfireball', 1, 'Improved Fireball', '🔥', 2, { dmg: { fireball: 8 } }, 'Fireball deals {8}% more damage.'), tl('ignite', 1, 'Ignite', '🔥', 3, { dot: 12 }, 'Burning effects deal {12}% more damage.'),
      tl('scorchtal', 2, 'Scorch', '🔥', 1, {}, () => 'Ability: a quick 1-second burst of flame.', 'scorch'), tl('criticalmass', 2, 'Critical Mass', '💥', 3, { crit: 1.5 }, '+{1.5}% critical strike chance.'),
      tl('masterofflame', 3, 'Master of Flame', '🌋', 2, { dmg: { flamestrike: 15, pyroblast: 10 } }, 'Flamestrike +{15}% and Pyroblast +{10}% damage.'), tl('combusttal', 4, 'Combustion', '💥', 1, {}, () => 'Ability: +40% critical strike chance with spells for 10 seconds.', 'combustion'),
      tl('firepower', 5, 'Fire Power', '🔥', 3, { sp: 4 }, '+{4}% spell power.'), tl('livingbombtal', 6, 'Living Bomb', '💣', 1, {}, () => 'Ability: the target burns and fire bursts onto enemies around it.', 'livingbomb') ] },
    frost: { name: 'Frost', role: 'dps', icon: '❄️', desc: 'Damage and control: slow, freeze and shatter your enemies.', talents: [
      tl('impfrostbolt', 1, 'Improved Frostbolt', '❄️', 2, { dmg: { frostbolt: 10 } }, 'Frostbolt deals {10}% more damage.'), tl('icefloes', 1, 'Ice Floes', '🧊', 2, { sta: 5 }, '+{5}% Stamina.'),
      tl('icelancetal', 2, 'Ice Lance', '🔱', 1, {}, () => 'Ability: an instant ice shard, triple damage on frozen or slowed enemies.', 'icelance'), tl('shatter', 2, 'Shatter', '💎', 3, { crit: 2 }, '+{2}% critical strike chance.'),
      tl('icybarriertal', 3, 'Ice Barrier', '🛡️', 1, {}, () => 'Ability: a barrier of ice absorbs damage.', 'icybarrier'), tl('wintersgrasp', 4, 'Winter\'s Chill', '🌨️', 3, { critDmg: 10 }, 'Critical strikes deal {10}% more damage.'),
      tl('arcticwinds', 5, 'Arctic Winds', '🌬️', 3, { sp: 4 }, '+{4}% spell power.'), tl('deepfreezetal', 6, 'Deep Freeze', '🥶', 1, {}, () => 'Ability: freeze the target solid, stunning it.', 'deepfreeze') ] },
    arcane: { name: 'Arcane', role: 'dps', icon: '✨', desc: 'Damage: raw arcane power, mana mastery and swift missiles.', talents: [
      tl('arcanefocus', 1, 'Arcane Focus', '✨', 3, { hit: 1 }, '+{1}% hit chance.'), tl('arcanemind', 1, 'Arcane Mind', '🧠', 3, { int: 4 }, '+{4}% Intellect.'),
      tl('slowtal', 2, 'Slow', '🐢', 1, {}, () => 'Ability: slow the target by 40%.', 'slow'), tl('missilebarrage', 2, 'Missile Barrage', '✨', 2, { dmg: { arcanemissiles: 15 } }, 'Arcane Missiles deal {15}% more damage.'),
      tl('presencetal', 3, 'Presence of Mind', '⏳', 1, {}, () => 'Ability: your next spell is instant.', 'presence'), tl('arcaneflows', 4, 'Arcane Flows', '🔮', 3, { regen: 15 }, '+{15}% mana regeneration.'),
      tl('arcpowertal', 5, 'Arcane Power', '🌀', 1, {}, () => 'Ability: spells deal 30% more damage for 15 seconds.', 'arcanepower'), tl('barragetal', 6, 'Arcane Barrage', '💠', 1, {}, () => 'Ability: arcane bolts hit your target and 2 enemies near it.', 'arcanebarrage') ] },
  },
  cleric: {
    holy: { name: 'Holy', role: 'heal', icon: '✚', desc: 'Healer: big heals and group healing.', talents: [
      tl('spiritualheal', 1, 'Spiritual Healing', '💛', 3, { heal: 4 }, 'Your heals are {4}% stronger.'), tl('holyspec', 1, 'Holy Specialization', '✨', 2, { crit: 2 }, '+{2}% critical strike chance.'),
      tl('impprayer', 2, 'Improved Prayer', '🙏', 2, { cost: { prayer: 6 } }, 'Prayer of Healing costs {6} less mana.'), tl('circletal', 2, 'Circle of Healing', '⭕', 1, {}, () => 'Ability: an instant heal on your whole group.', 'circle'),
      tl('serendipity', 3, 'Serendipity', '⏳', 3, { haste: 3 }, '+{3}% haste: faster casts.'), tl('meditation', 4, 'Meditation', '🧘', 3, { regen: 15 }, '+{15}% mana regeneration.'),
      tl('holywordtal', 5, 'Holy Word: Serenity', '🕊️', 1, {}, () => 'Ability: an instant, very large heal.', 'holyword'), tl('guardianangel', 6, 'Divine Grace', '👼', 1, { heal: 10, int: 5 }, () => 'Heals +10% and +5% Intellect.') ] },
    discipline: { name: 'Discipline', role: 'heal', icon: '🔆', desc: 'Healer: shields, damage prevention and smart burst healing.', talents: [
      tl('impshield', 1, 'Improved Shield', '🔆', 3, { dmg: { shieldp: 10, icybarrier: 10 } }, 'Power Word: Shield absorbs {10}% more.'), tl('innerfocus', 1, 'Inner Focus', '🧠', 3, { int: 3 }, '+{3}% Intellect.'),
      tl('penancetal', 2, 'Penance', '🔆', 1, {}, () => 'Ability: three bursts of healing on your target.', 'penance'), tl('twinsdisc', 2, 'Twin Disciplines', '☯️', 2, { heal: 3, sp: 3 }, 'Heals +{3}% and spell power +{3}%.'),
      tl('focusedwill', 3, 'Focused Will', '🛡️', 3, { sta: 4 }, '+{4}% Stamina.'), tl('painsupptal', 4, 'Pain Suppression', '🛡️', 1, {}, () => 'Ability: your target takes 50% less damage for 8 seconds.', 'painsupp'),
      tl('borrowedtime', 5, 'Borrowed Time', '⏳', 3, { haste: 3 }, '+{3}% haste.'), tl('grace', 6, 'Grace', '🕊️', 1, { heal: 12 }, () => 'Your heals are 12% stronger.') ] },
    shadow: { name: 'Shadow', role: 'dps', icon: '🌑', desc: 'Damage: shadow magic, draining and maddening your enemies.', talents: [
      tl('darkness', 1, 'Darkness', '🌑', 3, { sp: 3 }, '+{3}% spell power.'), tl('impswp', 1, 'Improved Pain', '🌑', 2, { dot: 15 }, 'Damage over time effects deal {15}% more.'),
      tl('mindblasttal', 2, 'Mind Blast', '🧠', 1, {}, () => 'Ability: a blast of shadow to the mind.', 'mindblast'), tl('shadowfocus', 2, 'Shadow Focus', '🎯', 3, { hit: 1 }, '+{1}% hit chance.'),
      tl('veiledshadows', 3, 'Veiled Shadows', '👤', 3, { crit: 1.5 }, '+{1.5}% critical strike chance.'), tl('shadowformtal', 4, 'Shadowform', '🌒', 1, {}, () => 'Ability: shadow spells +25% damage, you take 15% less.', 'shadowform'),
      tl('mindflay', 5, 'Twisted Faith', '🌀', 3, { dmg: { mindblast: 10, smite: 10 } }, 'Mind Blast and Smite deal {10}% more.'), tl('misery', 6, 'Misery', '😈', 1, { sp: 8, crit: 3 }, () => '+8% spell power and +3% critical strike chance.') ] },
  },
};
const CLASS_TREE_SKILLS = { warrior: TREE_SKILLS,
  ranger: { marksman: [['piercing', 1], ['barrage', 5], ['trueshot', 10]], survival: [['snaptrap', 1], ['flanking', 5], ['survivor', 10]], wild: [['natureswrath', 1], ['bramble', 5], ['mending', 10]] },
  mage: { fire: [['scorch', 1], ['dragonbreath', 5], ['meteor', 10]], frost: [['frostnova', 1], ['blizzard', 5], ['frozenorb', 10]], arcane: [['slow', 1], ['presence', 5], ['supernova', 10]] },
  cleric: { holy: [['lightwell', 1], ['sanctify', 5], ['apotheosis', 10]], discipline: [['radiance', 1], ['barrier', 5], ['painsupp', 10]], shadow: [['smitefury', 1], ['vampiric', 5], ['mindsear', 10]] },
};
// a few signature skills repeat a talent ability (both routes unlock it), which is fine
const treesOf = p => CLASS_TREES[(p && p.cls) || 'warrior'];
const treeSkillsOf = p => CLASS_TREE_SKILLS[(p && p.cls) || 'warrior'];
for (const k in ABILITIES) if (!ABILITIES[k].cls) ABILITIES[k].cls = 'warrior';
// class gear names
const CLASS_ITEM_NAMES = {
  ranger: { weapon: ['Shortbow', 'Longbow', 'Recurve Bow', 'Hunting Bow'], head: ['Hood', 'Cap', 'Coif'], chest: ['Jerkin', 'Tunic', 'Vest'], legs: ['Leggings', 'Breeches'], hands: ['Gloves', 'Bracers'], feet: ['Boots', 'Moccasins'] },
  mage: { weapon: ['Staff', 'Spellstaff', 'Rod', 'Battle Staff'], head: ['Hood', 'Cowl', 'Circlet'], chest: ['Robe', 'Vestments', 'Mantle'], legs: ['Trousers', 'Leggings'], hands: ['Gloves', 'Handwraps'], feet: ['Sandals', 'Slippers'] },
  cleric: { weapon: ['Mace', 'Scepter', 'Hammer'], twohand: ['Staff', 'Holy Staff'], shield: ['Tome', 'Holy Relic', 'Prayer Book'], head: ['Hood', 'Cowl', 'Circlet'], chest: ['Robe', 'Vestments', 'Raiment'], legs: ['Trousers', 'Leggings'], hands: ['Gloves', 'Handwraps'], feet: ['Sandals', 'Boots'] },
};
const CLASS_SLOTS = { warrior: SLOTS, ranger: SLOTS.filter(s => s !== 'shield'), mage: SLOTS.filter(s => s !== 'shield'), cleric: SLOTS };
const NO_ICON_YET = new Set(['fade', 'guardian', 'circle', 'holyword', 'penance', 'painsupp', 'mindblast', 'lightwell', 'apotheosis', 'radiance', 'smitefury', 'barrier', 'mindsear', 'voidform']); // painted icons still to come; these use their emoji
for (const k in ABILITIES) if (ABILITIES[k].cls !== 'warrior' && !NO_ICON_YET.has(k)) ICON_ART.add(k);

// ===================== Dungeons, version 2: big generated layouts, packs, champions and four bosses =====================
Object.assign(MOBS, {
  gutterjaw: { name: 'Gutterjaw the Houndmaster', art: 'units/bandit.webp', h: 2.4, hp: 170, hpL: 40, dmg: 7.5, dmgL: 2.5, speed: 3.8, aggro: 8, swing: 2.0, loot: 'humanoid', elite: true, mech: ['summon', 'frenzy'], adds: 'wolf' },
  mama: { name: 'Old Mother Redcap', art: 'units/soothsayer.webp', h: 2.4, hp: 180, hpL: 40, dmg: 7.5, dmgL: 2.6, speed: 3.6, aggro: 8, swing: 2.2, loot: 'humanoid', elite: true, mech: ['heal', 'burn'] },
  webweaver: { name: 'Webweaver Sssith', art: 'units/drider.webp', h: 2.8, hp: 210, hpL: 44, dmg: 8.5, dmgL: 2.8, speed: 3.6, aggro: 8, swing: 2.1, loot: 'spider', elite: true, poison: 0.35, webber: true, mech: ['summon', 'spray'], adds: 'spider' },
  husk: { name: 'The Cocooned Husk', art: 'units/ghast.webp', h: 2.8, hp: 220, hpL: 46, dmg: 8.5, dmgL: 2.9, speed: 3.2, aggro: 8, swing: 2.4, loot: 'undead', elite: true, mech: ['spray', 'slam'] },
  bonebreaker: { name: 'Bonebreaker Ugg', art: 'units/trollwarrior.webp', h: 3.2, hp: 250, hpL: 50, dmg: 10.5, dmgL: 3.3, speed: 3.4, aggro: 9, swing: 2.6, loot: 'orc', elite: true, mech: ['slam', 'cleave'] },
  firecaller: { name: 'Embermaw Firecaller', art: 'units/shaman.webp', h: 2.8, hp: 230, hpL: 48, dmg: 10, dmgL: 3.2, speed: 3.6, aggro: 9, swing: 2.4, loot: 'orc', elite: true, mech: ['burn', 'summon'], adds: 'raider' },
  pyreguard: { name: 'Pyreguard Ignar', art: 'units/inferno.webp', h: 3.4, hp: 280, hpL: 56, dmg: 11.5, dmgL: 3.5, speed: 3.4, aggro: 9, swing: 2.5, loot: 'demon', elite: true, mech: ['slam', 'burn', 'cleave'] },
  soulreaver: { name: 'Soulreaver Vex', art: 'units/wraith.webp', h: 3.2, hp: 270, hpL: 54, dmg: 11.5, dmgL: 3.5, speed: 3.8, aggro: 9, swing: 2.2, loot: 'undead', elite: true, mech: ['summon', 'spray', 'frenzy'], adds: 'shade' },
});
Object.assign(MOBS.skeev, { mech: ['frenzy'] }); Object.assign(MOBS.varn, { mech: ['slam', 'cleave', 'summon'], adds: 'enforcer' });
Object.assign(MOBS.broodkeeper, { mech: ['summon'], adds: 'spider' }); Object.assign(MOBS.arachnis, { mech: ['spray', 'summon', 'slam'], adds: 'webspinner' });
Object.assign(MOBS.grok, { mech: ['cleave', 'frenzy'] }); Object.assign(MOBS.zul, { mech: ['heal', 'burn', 'summon'], adds: 'skullsplitter' });
Object.assign(MOBS.ashra, { mech: ['spray', 'summon'], adds: 'voidling' }); Object.assign(MOBS.warden, { mech: ['slam', 'burn', 'cleave', 'summon'], adds: 'fiend' });
const DUNGEON_PLAN = {
  hideout: { trash: ['thug', 'cutter', 'enforcer'], bosses: ['skeev', 'gutterjaw', 'mama', 'varn'], rooms: ['Smugglers\' Tunnel', 'The Tunnels', 'Stolen Stores', 'Dice Den', 'Barracks', 'Kennels', 'Counting Room', 'The Pit', 'Rope Bridge', 'Brewery', 'Mother\'s Parlour', 'Varn\'s Hall'] },
  silkweb: { trash: ['spider', 'webspinner', 'spider'], bosses: ['broodkeeper', 'webweaver', 'husk', 'arachnis'], rooms: ['Webbed Mouth', 'The Nest', 'The Larder', 'Silken Deep', 'Egg Chamber', 'Hanging Gallery', 'Husk Pit', 'Weaver\'s Loom', 'Drip Cavern', 'Spinner\'s Ledge', 'Cocoon Hall', 'Queen\'s Lair'] },
  stronghold: { trash: ['raider', 'skullsplitter', 'shaman', 'skarnbrute'], bosses: ['grok', 'bonebreaker', 'firecaller', 'zul'], rooms: ['Back Gate', 'War Yard', 'The Pens', 'Fire Shrine', 'Armoury', 'Mess Hall', 'Bone Pit', 'Drum Hall', 'Training Pit', 'Ember Forge', 'Totem Hall', 'Zul\'s Sanctum'] },
  sanctum: { trash: ['fiend', 'voidling', 'shade', 'wailer'], bosses: ['ashra', 'pyreguard', 'soulreaver', 'warden'], rooms: ['Rift Gate', 'Hall of Embers', 'Void Gallery', 'Burning Cloister', 'Ash Library', 'Chamber of Echoes', 'Molten Stair', 'Reliquary', 'Soul Well', 'Pyre Court', 'Shattered Nave', 'Heart of the Sanctum'] },
};
function genDungeons(ids) {
  for (const id of ids) {
    const D = ZONES[id], P = DUNGEON_PLAN[id], SZ = D.sizeHint || 110, NB = P.bosses.length, MAIN = D.mainRooms || 9, SIDE = D.sideRooms || 4; for (const k of Object.keys(AREAS)) if (AREAS[k].zone === id) delete AREAS[k];
    let rooms, links, mainCount, s, rnd; for (let attempt = 0; attempt < 40; attempt++) { // try seeds until the layout is big enough
    s = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) & 0x7fffff, 17 + attempt * 7919); rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    rooms = [{ x: 14, y: SZ / 2, r: 5.5 }]; links = []; const ok = (x, y, r) => x > r + 4 && y > r + 4 && x < SZ - r - 4 && y < SZ - r - 4 && rooms.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r + 3.5);
    let dir = 0; // a winding main route east, with side rooms off it
    for (let i = 1; i < MAIN; i++) { const prev = rooms[rooms.length - 1]; let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries++) { const a = dir + (rnd() - 0.5) * (1.6 + tries * 0.03), d = 14 + rnd() * 5, r = i === MAIN - 1 ? 8.5 : 5.5 + rnd() * 2, x = prev.x + Math.cos(a) * d, y = prev.y + Math.sin(a) * d;
        if (ok(x, y, r)) { rooms.push({ x, y, r, main: true }); links.push([rooms.length - 2, rooms.length - 1]); dir = a * 0.5; placed = true; } }
      if (!placed) break; }
    mainCount = rooms.length;
    for (let k = 0; k < SIDE; k++) { const from = 1 + Math.floor(rnd() * (mainCount - 2)), o = rooms[from];
      for (let tries = 0; tries < 120; tries++) { const a = (rnd() < 0.5 ? -1 : 1) * (Math.PI / 2 + (rnd() - 0.5) * 0.8), d = 14 + rnd() * 4, r = 5.5 + rnd() * 1.5, x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d;
        if (ok(x, y, r)) { rooms.push({ x, y, r }); links.push([from, rooms.length - 1]); break; } } }
    if (mainCount >= MAIN && rooms.length >= MAIN + 3) break; }
    const bossAt = Array.from({ length: NB }, (_, b) => b === NB - 1 ? mainCount - 1 : Math.max(2, Math.round(mainCount * (0.33 + 0.45 * b / Math.max(1, NB - 2))))); for (let b = 1; b < NB; b++) if (bossAt[b] <= bossAt[b - 1]) bossAt[b] = bossAt[b - 1] + 1;
    const keys = rooms.map((r, i) => `${id}_r${i}`); const [lo, hi] = D.lv;
    rooms.forEach((r, i) => {
      const a = { zone: id, name: P.rooms[i % P.rooms.length], x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, r: Math.round(r.r * 10) / 10, packs: [] };
      if (i > 0) { const bi = bossAt.indexOf(i), packs = bi >= 0 ? (bi === NB - 1 ? 2 : 1) : 2 + (rnd() < 0.5 ? 1 : 0), depth = i / (rooms.length - 1);
        for (let k = 0; k < packs; k++) { const n = 2 + Math.floor(rnd() * 3), lvl = Math.round(lo + (hi - lo) * Math.min(1, depth + rnd() * 0.25)), champ = rnd() < 0.3 + depth * 0.25;
          a.packs.push({ types: Array.from({ length: champ ? Math.max(2, n - 1) : n }, () => P.trash[Math.floor(rnd() * P.trash.length)]), lvl, champ }); }
        if (bi >= 0) { const b = P.bosses[bi]; a.boss = [b, bi === NB - 1 ? hi : Math.round(lo + (hi - lo) * (0.35 + 0.55 * bi / Math.max(1, NB - 1))), a.x + 2, a.y - 1]; } }
      AREAS[keys[i]] = a;
    });
    D.size = SZ; D.links = links.map(([u, v]) => [keys[u], keys[v]]); D.bosses = P.bosses; D.arrive = [rooms[0].x + 1.5, rooms[0].y + 1]; D.spawn = D.arrive; D.exitAt = [rooms[0].x - 2.5, rooms[0].y - 1.5];
  }
}
genDungeons(DUNGEONS);
// ===================== Difficulties, legendaries, travel =====================
const DIFF = [
  { k: 'normal', name: 'Normal', hp: 1, dmg: 1, lv: 0, ilvl: 0, epic: [0.15, 0.33], leg: [0, 0], color: '#e8e8e8' },
  { k: 'heroic', name: 'Heroic', hp: 1.7, dmg: 1.45, lv: 1, ilvl: 3, epic: [0.3, 0.6], leg: [0, 0], color: '#5fb0ff' },
  { k: 'mythic', name: 'Mythic', hp: 2.6, dmg: 2, lv: 2, ilvl: 6, epic: [0.5, 1], leg: [0.01, 0.05], color: '#ff8000' },
];
RARITY.push({ name: 'Legendary', color: '#ff8000', mult: 3 });
ITEM_ADJ[5] = ['Ancient'];
const LEGENDARY = {
  flame: { name: 'Emberheart', desc: 'Your hits can burst into flame for extra fire damage.', roles: ['dps', 'tank'] },
  storm: { name: 'Stormcaller', desc: 'Your hits can chain lightning to nearby enemies.', roles: ['dps'] },
  lifesteal: { name: 'Bloodthorn', desc: 'You heal for 6% of the damage you deal.', roles: ['dps', 'tank'] },
  swift: { name: 'Windrunner', desc: '+10% haste and 15% faster movement.', roles: ['dps', 'heal'] },
  bloom: { name: 'Lifebloom', desc: 'Your heals are 20% stronger and can spill onto the whole party.', roles: ['heal'] },
  bulwark: { name: 'Unbreakable', desc: 'You take 10% less damage and cause 20% more threat.', roles: ['tank'] },
};
Object.assign(BUFFS, {
  bossburn: { name: 'Burning', icon: '🔥', dur: 8, tick: 2, dmg: lvl => 2 + lvl },
  bossfrenzy: { name: 'Frenzy', icon: '💢', dur: 8 },
  mounted: { name: 'Mounted', icon: '🐎', dur: 1e9, speed: 1.7 },
});
const WAYSTONES = {
  brightwater: { name: 'Brightwater', zone: 'thornvale', area: 'town' },
  mill: { name: 'Millbrook', zone: 'thornvale', area: 'mill' },
  silkwood: { name: 'Silkwood Edge', zone: 'thornvale', area: 'silk' },
  tower: { name: 'Old Watchtower', zone: 'thornvale', area: 'tower' },
  fort: { name: 'Fort Dawnwatch', zone: 'emberreach', area: 'fort' },
  ashfields: { name: 'The Ashfields', zone: 'emberreach', area: 'ashfields' },
  hollowmere: { name: 'Hollowmere Ruins', zone: 'emberreach', area: 'hollowmere' },
  sootmere: { name: 'Sootmere', zone: 'emberreach', area: 'sootmere' },
};
const MOUNT_LEVEL = 5, HEARTH_CD = 300;
const TRAVEL_KEYS = {
  hearth: { name: 'Hearthstone', icon: '🏠', desc: 'Return to the inn where you last rested. 5 second cast, 5 minute cooldown.' },
  mount: { name: 'Summon Horse', icon: '🐎', desc: 'Ride at 170% speed. Not in combat or dungeons; taking damage or attacking dismounts you.' },
};

// ===================== Crafting materials, rare monsters, world bosses and zone events =====================
const MATS = { scrap: { name: 'Iron Scrap', icon: '🔩' }, dust: { name: 'Arcane Dust', icon: '✨' }, shard: { name: 'Radiant Shard', icon: '💎' }, ember: { name: 'Ember of Legends', icon: '🔥' } };
// what breaking down an item gives, by rarity (gray, white, green, blue, purple, legendary)
const SALVAGE = [{ scrap: 1 }, { scrap: 2 }, { scrap: 2, dust: 2 }, { dust: 3, shard: 1 }, { shard: 3, ember: 1 }, { ember: 3 }];
const UPGRADE_MAX = 5;
// named rare monsters that appear now and then; each reuses a monster's look
const RARES = {
  greymane: { zone: 'thornvale', type: 'wolf', name: 'Old Greymane', level: 4, area: 'meadow' },
  tusker: { zone: 'thornvale', type: 'boar', name: 'Tusker the Unbroken', level: 5, area: 'fields' },
  scrapjaw: { zone: 'thornvale', type: 'thug', name: 'Scrapjaw', level: 7, area: 'camp' },
  nettle: { zone: 'thornvale', type: 'spider', name: 'Widow Nettle', level: 9, area: 'silk' },
  bramblehide: { zone: 'thornvale', type: 'bear', name: 'Bramblehide', level: 10, area: 'thorn' },
  emberfang: { zone: 'emberreach', type: 'cinderfox', name: 'Emberfang', level: 12, area: 'ashfields' },
  charhorn: { zone: 'emberreach', type: 'ashbull', name: 'Old Charhorn', level: 13, area: 'ashfields' },
  grimtusk: { zone: 'emberreach', type: 'skullsplitter', name: 'Grimtusk the Exile', level: 15, area: 'warcamp' },
  weeping: { zone: 'emberreach', type: 'shade', name: 'The Weeping Knight', level: 17, area: 'hollowmere' },
  gloomcap: { zone: 'emberreach', type: 'croaker', name: 'Gloomcap', level: 18, area: 'fungal' },
  xal: { zone: 'emberreach', type: 'fiend', name: 'Rift Stalker Xal', level: 20, area: 'rift' },
};
// one world boss per zone: very tough, with dungeon-style mechanics; returns 30 minutes after it falls
const WORLD_BOSSES = {
  thornvale: { type: 'bear', name: 'Gorehowl the Ancient', level: 12, area: 'thorn', mech: ['slam', 'frenzy', 'summon'], adds: 'wolf' },
  emberreach: { type: 'fiend', name: 'Kazzrath the Worldbreaker', level: 22, area: 'sootmere', mech: ['slam', 'burn', 'cleave', 'summon'], adds: 'voidling' },
};
const WORLD_BOSS_RESPAWN = 30 * 60 * 1000;
// timed zone events: defeat the invaders before time runs out
const ZONE_EVENTS = {
  raid: { zone: 'thornvale', name: 'Redcap Raid', area: 'fields', types: ['thug', 'cutter'], lvl: [3, 5], n: 12, text: 'Redcaps are raiding the South Fields! Drive them off.' },
  wolves: { zone: 'thornvale', name: 'The Hungry Pack', area: 'meadow', types: ['wolf'], lvl: [2, 4], n: 12, text: 'A starving wolf pack is running wild in Greyfang Meadow!' },
  brood: { zone: 'thornvale', name: 'Silkwood Swarm', area: 'silk', types: ['spider'], lvl: [7, 9], n: 12, text: 'Spiders are pouring out of Silkwood!' },
  warparty: { zone: 'emberreach', name: 'Skarn War Party', area: 'ashfields', types: ['raider', 'skullsplitter'], lvl: [11, 13], n: 12, text: 'A Skarn war party is marching across the Ashfields!' },
  dead: { zone: 'emberreach', name: 'The Restless Dead', area: 'hollowmere', types: ['shade', 'wailer'], lvl: [14, 16], n: 12, text: 'The dead are rising in Hollowmere Ruins!' },
  surge: { zone: 'emberreach', name: 'Rift Surge', area: 'rift', types: ['fiend', 'voidling'], lvl: [17, 19], n: 12, text: 'The Ashen Rift is surging. Close it by slaying what comes through!' },
};
const EVENT_TIME = 240;
