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
const MAX_LEVEL = 20;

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

// bigger bags, sold by every merchant: each one adds 4 slots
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
const ROLE_ICON = { tank: '🛡️', healer: '✚', dps: '⚔️' };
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
