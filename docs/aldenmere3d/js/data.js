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

const XP_NEXT = [0, 400, 900, 1500, 2200, 3000, 3900, 4900, 6000, 7200, 8500, 10000];
const MAX_LEVEL = 10; // this zone's cap; later zones raise it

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
  'cruelty', 'impstrike', 'deepwounds', 'twohand', 'imprend', 'impale', 'weaponmastery', 'unbridled', 'boomingvoice', 'enrage', 'bloodcraze', 'flurry', 'rampage', 'toughness', 'shieldspec', 'anticipation', 'impthunder', 'vitality', 'defiance', 'impblock', 'shieldmastery', 'potion', 'bread', 'battletrance', 'frenzy']);
const ICON_ALIAS = {};
const ICON_FOR_BUFF = { shout: 'shout', block: 'shieldwall', rend: 'rend', laststand: 'laststand', sweeping: 'sweeping', bladestorm: 'bladestorm', deathwish: 'deathwish', reckless: 'recklessness', enrage: 'enrage', flurry: 'flurry', wall: 'wall', hamstring: 'hamstring', demo: 'demoshout', deepwounds: 'deepwounds', revengeok: 'revenge', victory: 'victory' };
// Gear roles: which stats each kind of gear rolls
const STAT_NAME = { str: 'Strength', sta: 'Stamina', agi: 'Agility', armor: 'Armor', crit: 'Critical strike', hit: 'Hit', haste: 'Haste', dodge: 'Dodge', parry: 'Parry', block: 'Block chance', blockv: 'Block value' };
const PCT_STATS = ['crit', 'hit', 'haste', 'dodge', 'parry', 'block'];
const ROLE = { tank: { name: 'Tank', icon: '🛡️', color: '#6fb8ff', main: 'sta', secondary: ['dodge', 'parry', 'block'] }, dps: { name: 'Damage', icon: '⚔️', color: '#ff9a6a', main: 'str', secondary: ['crit', 'hit', 'haste'] } };
const ROLE_SUFFIX = { tank: { sta: 'of the Bulwark', dodge: 'of Evasion', parry: 'of the Sentinel', block: 'of the Wall' }, dps: { str: 'of the Bear', crit: 'of Slaying', hit: 'of Precision', haste: 'of Fury' } };
ITEM_NAMES.twohand = ['Greatsword', 'Greataxe', 'Warhammer', 'Claymore'];
