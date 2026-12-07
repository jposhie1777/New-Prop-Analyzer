'use strict';
// ===== Shards of Aldenmere: levels 21-50 (new skills, deeper talent trees) and professions. Loaded after data.js. =====

// ---------- new trainable skills, levels 24-48 ----------
A_('warrior', {
  mightyblow: { name: 'Mighty Blow', icon: '🔨', lvl: 24, cost: 25, cd: 8, range: 1.7, kind: 'melee', mult: 1.5, bonus: 18, perLvl: 3.2, train: 3000, desc: 'A crushing two-handed swing for 150% weapon damage plus extra damage.' },
  shockwave: { name: 'Shockwave', icon: '🌊', lvl: 30, cost: 25, cd: 15, kind: 'aoe', radius: 4, mult: 0.9, bonus: 16, perLvl: 2.6, train: 4500, desc: 'Slam the ground: damage and slow every enemy within 4 yards.' },
  battlecry: { name: 'Battle Cry', icon: '🗣️', lvl: 36, cost: 0, cd: 90, kind: 'buff', buff: 'battlecry', offGcd: true, train: 6500, desc: '+15% attack power and +8% critical strike chance for 20 seconds.' },
  rallying: { name: 'Rallying Cry', icon: '💪', lvl: 42, cost: 0, cd: 120, kind: 'buff', buff: 'rally', offGcd: true, train: 9000, desc: 'Heal 30% of your health over 6 seconds.' },
  avatar: { name: 'Avatar', icon: '🗿', lvl: 48, cost: 0, cd: 120, kind: 'buff', buff: 'avatar', offGcd: true, train: 12000, desc: 'Become a giant: +20% attack power and 15% less damage taken for 20 seconds.' },
});
A_('ranger', {
  blackarrow: { name: 'Black Arrow', icon: '🖤', lvl: 24, cost: 20, cd: 10, range: 9, kind: 'shot', mult: 0.8, bonus: 10, perLvl: 2, dot: 'blackarrow', train: 3000, desc: 'A cursed arrow: damage now and shadow damage over 15 seconds.' },
  huntersfury: { name: 'Hunter\'s Fury', icon: '🔥', lvl: 30, cd: 90, kind: 'buff', buff: 'hfury', offGcd: true, train: 4500, desc: 'Shoot 30% faster for 12 seconds.' },
  stormarrows: { name: 'Storm of Arrows', icon: '⛈️', lvl: 36, cost: 40, cd: 15, range: 10, kind: 'shot', mult: 0.7, bonus: 8, perLvl: 1.8, aoeAt: 4, hits: 2, train: 6500, desc: 'Two waves of arrows hit your target and everything near it.' },
  spiritmend: { name: 'Spirit Mend', icon: '💚', lvl: 42, cd: 45, kind: 'heal', self: true, bonus: 40, perLvl: 8, apc: 0.8, train: 9000, desc: 'Heal yourself with the spirit of the wild.' },
  deadeye: { name: 'Deadeye', icon: '👁️', lvl: 48, cost: 35, cd: 12, range: 11, kind: 'shot', cast: 2.4, mult: 3.0, bonus: 30, perLvl: 5, critBonus: 0.2, train: 12000, desc: 'A perfect shot for 300% weapon damage, +20% critical strike chance.' },
});
A_('mage', {
  arcaneblast: { name: 'Arcane Blast', icon: '💥', lvl: 24, cost: 18, range: 9, kind: 'spell', cast: 1.8, bonus: 22, perLvl: 5, spc: 0.75, fxk: 'arcane', train: 3000, desc: 'A heavy blast of arcane power.' },
  cometstorm: { name: 'Comet Storm', icon: '☄️', lvl: 30, cost: 35, cd: 15, range: 10, kind: 'spell', bonus: 14, perLvl: 3.5, spc: 0.45, aoeAt: 3.5, hits: 3, fxk: 'frost', train: 4500, desc: 'Three icy comets crash onto your target and everything around it.' },
  manashield: { name: 'Mana Shield', icon: '🔷', lvl: 36, cost: 20, cd: 30, kind: 'heal', shield: 1, self: true, bonus: 50, perLvl: 12, spc: 1.0, train: 6500, desc: 'A shield of mana absorbs damage for 30 seconds.' },
  mirror: { name: 'Mirror Image', icon: '🪞', lvl: 42, cd: 120, kind: 'buff', buff: 'mirror', offGcd: true, train: 9000, desc: 'Illusions confuse your enemies: take 30% less damage and deal 10% more for 15 seconds.' },
  timewarp: { name: 'Time Warp', icon: '⌛', lvl: 48, cd: 150, kind: 'buff', buff: 'timewarp', offGcd: true, train: 12000, desc: 'Bend time: +30% haste and 15% more spell damage for 20 seconds.' },
});
A_('cleric', {
  holylight: { name: 'Holy Light', icon: '🌟', lvl: 24, cost: 22, range: 10, kind: 'heal', cast: 2.0, bonus: 70, perLvl: 15, spc: 1.6, train: 3000, desc: 'A strong, steady heal.' },
  judgment: { name: 'Judgment', icon: '⚖️', lvl: 30, cost: 15, cd: 8, range: 9, kind: 'spell', bonus: 24, perLvl: 5, spc: 0.7, stun: 2, fxk: 'holy', train: 4500, desc: 'Judge an enemy: holy damage and a 2 second stun.' },
  sanctuary: { name: 'Sanctuary', icon: '⛪', lvl: 36, cost: 40, cd: 30, kind: 'heal', group: 12, hot: 'renew', bonus: 40, perLvl: 9, spc: 1.0, train: 6500, desc: 'Bless the ground: your whole group heals over 12 seconds.' },
  prayermend: { name: 'Prayer of Mending', icon: '🙏', lvl: 42, cost: 20, cd: 10, range: 10, kind: 'heal', hits: 2, bonus: 30, perLvl: 7, spc: 0.8, train: 9000, desc: 'Two quick heals on your target.' },
  ascension: { name: 'Divine Ascension', icon: '😇', lvl: 48, cd: 150, kind: 'buff', buff: 'ascension', offGcd: true, train: 12000, desc: 'Ascend: +30% healing, +20% spell damage and 20% less damage taken for 20 seconds.' },
});

// ---------- talent abilities (tier 8) and 20-point signature skills ----------
A_('warrior', {
  skullsplit: { name: 'Skullsplitter', icon: '💀', cost: 30, cd: 10, range: 1.7, kind: 'melee', mult: 2.0, bonus: 20, perLvl: 4, talent: true, desc: 'A brutal overhead blow for 200% weapon damage.' },
  ravager: { name: 'Ravager', icon: '🌪️', cost: 30, cd: 20, kind: 'aoe', radius: 4, mult: 1.4, bonus: 25, perLvl: 4, noSlow: true, talent: true, desc: 'Hurl a spinning blade: heavy damage to every enemy within 4 yards.' },
  bloodbath: { name: 'Bloodbath', icon: '🩸', cost: 25, cd: 8, range: 1.7, kind: 'melee', mult: 1.6, bonus: 16, perLvl: 3.5, talent: true, desc: 'A savage strike for 160% weapon damage.' },
  odyn: { name: 'Odyn\'s Fury', icon: '⚡', cost: 30, cd: 20, kind: 'aoe', radius: 4, mult: 1.3, bonus: 22, perLvl: 4, noSlow: true, talent: true, desc: 'Unleash a storm of blows on every enemy within 4 yards.' },
  thunderslam: { name: 'Thunderous Slam', icon: '🌩️', cost: 20, cd: 10, kind: 'aoe', radius: 3.5, mult: 0.8, bonus: 14, perLvl: 3, talent: true, desc: 'Slam your shield into the ground: damage and slow nearby enemies, with lots of threat.' },
  unyielding: { name: 'Unyielding', icon: '🏔️', cost: 0, cd: 120, kind: 'buff', buff: 'unyield', offGcd: true, talent: true, desc: 'Take 50% less damage for 8 seconds.' },
});
A_('ranger', {
  sniper: { name: 'Sniper Shot', icon: '🔭', cost: 30, cd: 10, range: 12, kind: 'shot', cast: 2.2, mult: 2.8, bonus: 16, perLvl: 3.5, talent: true, desc: 'A long-range shot for 280% weapon damage.' },
  rainofdeath: { name: 'Rain of Death', icon: '🌧️', cost: 45, cd: 20, range: 10, kind: 'shot', mult: 0.9, bonus: 10, perLvl: 2.2, aoeAt: 4, hits: 3, talent: true, desc: 'Three volleys rain down on your target and everything near it.' },
  netshot: { name: 'Barbed Net', icon: '🕸️', cost: 20, cd: 15, range: 9, kind: 'shot', mult: 0.8, bonus: 8, perLvl: 2, debuff: 'trapped', dot: 'sting', talent: true, desc: 'Net the target in place for 6 seconds and poison it.' },
  mongoose: { name: 'Mongoose Fury', icon: '🦡', cost: 25, cd: 8, range: 2.4, kind: 'shot', mult: 0.8, bonus: 4, perLvl: 1.5, hits: 4, talent: true, desc: 'Four lightning-fast close-range strikes.' },
  thornstorm: { name: 'Thornstorm', icon: '🌵', cost: 30, cd: 12, range: 9, kind: 'spell', bonus: 18, perLvl: 4, apc: 0.6, aoeAt: 3.5, dot: 'thorns', fxk: 'nature', talent: true, desc: 'A storm of thorns hits everything around your target.' },
  spiritwild: { name: 'Spirit of the Wild', icon: '🦌', cd: 120, kind: 'buff', buff: 'spiritwild', offGcd: true, talent: true, desc: '+25% attack power and you heal over time for 12 seconds.' },
});
A_('mage', {
  phoenix: { name: 'Phoenix Flames', icon: '🐦‍🔥', cost: 20, cd: 8, range: 9, kind: 'spell', bonus: 20, perLvl: 4.5, spc: 0.6, aoeAt: 2.5, fxk: 'fire', talent: true, desc: 'Fiery wings strike your target and enemies close to it.' },
  inferno: { name: 'Inferno', icon: '🌋', cost: 45, cd: 25, range: 10, kind: 'spell', bonus: 30, perLvl: 6, spc: 0.9, aoeAt: 4, dot: 'burn', fxk: 'fire', talent: true, desc: 'A sea of fire engulfs your target and everything around it.' },
  glacial: { name: 'Glacial Spike', icon: '🧊', cost: 25, cd: 12, range: 10, kind: 'spell', cast: 2.5, bonus: 36, perLvl: 7, spc: 1.1, stun: 2, fxk: 'frost', talent: true, desc: 'A massive spike of ice that also freezes the target for 2 seconds.' },
  iceage: { name: 'Ice Age', icon: '🏔️', cost: 40, cd: 25, kind: 'spell', aoeSelf: 5, bonus: 24, perLvl: 5, spc: 0.7, debuff: 'root', fxk: 'frost', talent: true, desc: 'Freeze everything within 5 yards solid, damaging it.' },
  arcorb: { name: 'Arcane Orb', icon: '🔮', cost: 25, cd: 10, range: 9, kind: 'spell', bonus: 22, perLvl: 5, spc: 0.6, multi: 3, fxk: 'arcane', talent: true, desc: 'An orb of arcane power hits your target and 3 enemies near it.' },
  arcsurge: { name: 'Arcane Surge', icon: '🌠', cost: 30, cd: 30, range: 9, kind: 'spell', bonus: 40, perLvl: 8, spc: 1.2, aoeAt: 3, fxk: 'arcane', talent: true, desc: 'Release all your power in one devastating burst.' },
});
A_('cleric', {
  divinestar: { name: 'Divine Star', icon: '✴️', cost: 25, cd: 12, kind: 'heal', group: 10, bonus: 30, perLvl: 7, spc: 0.8, talent: true, desc: 'A star of light heals everyone in your group.' },
  salvation: { name: 'Salvation', icon: '🕊️', cost: 40, cd: 120, kind: 'heal', group: 15, bonus: 90, perLvl: 20, spc: 2.2, talent: true, desc: 'A miracle: a huge heal on your whole group.' },
  atonement: { name: 'Atonement Shield', icon: '🔰', cost: 20, cd: 10, range: 10, kind: 'heal', shield: 1, bonus: 45, perLvl: 10, spc: 1.1, talent: true, desc: 'A strong shield on your target.' },
  rapture: { name: 'Rapture', icon: '🌈', cost: 30, cd: 120, kind: 'partybuff', buff: 'rapture', talent: true, desc: 'Your whole group takes 30% less damage for 8 seconds.' },
  voidbolt: { name: 'Void Bolt', icon: '🟣', cost: 18, cd: 6, range: 9, kind: 'spell', bonus: 26, perLvl: 5.5, spc: 0.75, fxk: 'shadow', talent: true, desc: 'An instant bolt of void energy.' },
  shadowcrash: { name: 'Shadow Crash', icon: '🌑', cost: 35, cd: 20, range: 10, kind: 'spell', bonus: 30, perLvl: 6, spc: 0.9, aoeAt: 4, dot: 'swp', fxk: 'shadow', talent: true, desc: 'Hurl shadow at your target: damage and Shadow Word: Pain on everything near it.' },
});
Object.assign(BUFFS, {
  battlecry: { name: 'Battle Cry', icon: '🗣️', dur: 20, apMult: 0.15, critAdd: 0.08 }, rally: { name: 'Rallying Cry', icon: '💪', dur: 6, hot: 0.05, tick: 1 },
  avatar: { name: 'Avatar', icon: '🗿', dur: 20, apMult: 0.2, dmgTaken: 0.85 }, unyield: { name: 'Unyielding', icon: '🏔️', dur: 8, dmgTaken: 0.5 },
  blackarrow: { name: 'Black Arrow', icon: '🖤', dur: 15, tick: 3, dmg: l => 8 + l * 3.2 }, hfury: { name: 'Hunter\'s Fury', icon: '🔥', dur: 12, hasteAdd: 0.3 },
  spiritwild: { name: 'Spirit of the Wild', icon: '🦌', dur: 12, apMult: 0.25, hot: 0.03, tick: 1 },
  mirror: { name: 'Mirror Image', icon: '🪞', dur: 15, dmgTaken: 0.7, spellDmg: 1.1 }, timewarp: { name: 'Time Warp', icon: '⌛', dur: 20, hasteAdd: 0.3, spellDmg: 1.15 },
  ascension: { name: 'Divine Ascension', icon: '😇', dur: 20, healMult: 1.3, spellDmg: 1.2, dmgTaken: 0.8 }, rapture: { name: 'Rapture', icon: '🌈', dur: 8, dmgTaken: 0.7 },
});
const SHORT_EXTRA = ({
  mightyblow: 'Mighty', shockwave: 'Shockwave', battlecry: 'Battle Cry', rallying: 'Rally', avatar: 'Avatar', blackarrow: 'Black Arrow', huntersfury: 'Fury', stormarrows: 'Storm', spiritmend: 'Mend', deadeye: 'Deadeye',
  arcaneblast: 'Blast', cometstorm: 'Comets', manashield: 'Shield', mirror: 'Mirror', timewarp: 'Time Warp', holylight: 'Holy Light', judgment: 'Judgment', sanctuary: 'Sanctuary', prayermend: 'Mending', ascension: 'Ascend',
  skullsplit: 'Skullsplit', ravager: 'Ravager', bloodbath: 'Bloodbath', odyn: 'Odyn', thunderslam: 'Slam', unyielding: 'Unyield', sniper: 'Sniper', rainofdeath: 'Rain', netshot: 'Net', mongoose: 'Mongoose', thornstorm: 'Thorns', spiritwild: 'Spirit',
  phoenix: 'Phoenix', inferno: 'Inferno', glacial: 'Spike', iceage: 'Ice Age', arcorb: 'Orb', arcsurge: 'Surge', divinestar: 'Star', salvation: 'Salvation', atonement: 'Atone', rapture: 'Rapture', voidbolt: 'Void Bolt', shadowcrash: 'Crash',
});

// ---------- deeper talent trees: tiers 7-11 (tier n needs (n-1)*2 points in the tree), and a signature skill at 20 points ----------
// new talent effects: str/armor/dodge/parry/block (+%), dr (% less damage taken)
const DEEP = {
  warrior: {
    weapons: [tl('wp_titan', 7, 'Titan\'s Grip', '🪓', 3, { ap: 4 }, '+{4}% attack power.'), tl('wp_precise', 7, 'Precise Strikes', '🎯', 3, { crit: 1, hit: 1 }, '+{1}% critical strike and hit chance.'),
      tl('wp_brutal', 8, 'Brutal Force', '💥', 2, { critDmg: 10 }, 'Critical strikes deal {10}% more damage.'), tl('wp_skull', 8, 'Skullsplitter', '💀', 1, {}, () => 'Ability: a brutal blow for 200% weapon damage.', 'skullsplit'),
      tl('wp_blademaster', 9, 'Blademaster', '⚔️', 3, { dmg: { strike: 8, mortal: 8, overpower: 8, skullsplit: 8 } }, 'Heroic Strike, Mortal Strike, Overpower and Skullsplitter deal {8}% more.'),
      tl('wp_relentless', 10, 'Relentless', '🔥', 2, { haste: 3, ap: 3 }, '+{3}% haste and attack power.'), tl('wp_warbringer', 11, 'Warbringer', '👑', 1, { ap: 10, crit: 3 }, () => '+10% attack power and +3% critical strike chance.')],
    fury: [tl('fu_bloodlust', 7, 'Bloodlust', '🩸', 3, { haste: 2 }, '+{2}% haste.'), tl('fu_ferocity', 7, 'Unchecked Ferocity', '😡', 3, { str: 3 }, '+{3}% Strength.'),
      tl('fu_savagery', 8, 'Savagery', '💢', 2, { critDmg: 10 }, 'Critical strikes deal {10}% more damage.'), tl('fu_bloodbath', 8, 'Bloodbath', '🩸', 1, {}, () => 'Ability: a savage strike for 160% weapon damage.', 'bloodbath'),
      tl('fu_carnage', 9, 'Carnage', '🪓', 3, { dmg: { bloodthirst: 8, ragingblow: 8, onslaught: 8, bloodbath: 8 } }, 'Bloodthirst, Raging Blow, Onslaught and Bloodbath deal {8}% more.'),
      tl('fu_frenzied', 10, 'Frenzied Endurance', '💚', 2, { sta: 4, crit: 1 }, '+{4}% Stamina and +{1}% critical strike chance.'), tl('fu_berserker', 11, 'Berserker King', '👑', 1, { haste: 6, crit: 3 }, () => '+6% haste and +3% critical strike chance.')],
    bulwark: [tl('bw_bastion', 7, 'Bastion', '🏰', 3, { armor: 5 }, '+{5}% armour.'), tl('bw_resolve', 7, 'Iron Resolve', '🛡️', 3, { sta: 3 }, '+{3}% Stamina.'),
      tl('bw_deflect', 8, 'Deflection', '⚔️', 2, { parry: 2, dodge: 1 }, '+{2}% parry and +{1}% dodge.'), tl('bw_slam', 8, 'Thunderous Slam', '🌩️', 1, {}, () => 'Ability: slam the ground, damaging and slowing nearby enemies.', 'thunderslam'),
      tl('bw_guard', 9, 'Unbreakable Guard', '🧱', 3, { dr: 2 }, 'Take {2}% less damage.'), tl('bw_wall', 10, 'Shield Mastery', '🛡️', 2, { block: 3 }, '+{3}% block chance.'),
      tl('bw_juggernaut', 11, 'Juggernaut', '👑', 1, { sta: 10, dr: 5 }, () => '+10% Stamina and take 5% less damage.')],
  },
  ranger: {
    marksman: [tl('mm_eagle', 7, 'Eagle Eye', '🦅', 3, { crit: 1, hit: 1 }, '+{1}% critical strike and hit chance.'), tl('mm_steady', 7, 'Steady Hands', '🤲', 3, { ap: 4 }, '+{4}% attack power.'),
      tl('mm_lethal', 8, 'Lethal Aim', '☠️', 2, { critDmg: 10 }, 'Critical strikes deal {10}% more damage.'), tl('mm_sniper', 8, 'Sniper Shot', '🔭', 1, {}, () => 'Ability: a long-range shot for 280% weapon damage.', 'sniper'),
      tl('mm_deadly', 9, 'Deadly Volleys', '🏹', 3, { dmg: { aimedshot: 8, multishot: 10, sniper: 8, volley: 10 } }, 'Aimed Shot, Sniper Shot, Multi-Shot and Volley deal {8}% more.'),
      tl('mm_focus', 10, 'Perfect Focus', '🎯', 2, { regen: 10, haste: 2 }, '+{10}% focus regeneration and +{2}% haste.'), tl('mm_legend', 11, 'Living Legend', '👑', 1, { ap: 10, crit: 3 }, () => '+10% attack power and +3% critical strike chance.')],
    survival: [tl('sv_hardened', 7, 'Hardened', '🛡️', 3, { sta: 4 }, '+{4}% Stamina.'), tl('sv_quick', 7, 'Quick Reflexes', '⚡', 3, { agi: 3 }, '+{3}% Agility.'),
      tl('sv_evade', 8, 'Evasion', '💨', 2, { dodge: 3 }, '+{3}% dodge.'), tl('sv_net', 8, 'Barbed Net', '🕸️', 1, {}, () => 'Ability: net the target in place and poison it.', 'netshot'),
      tl('sv_savage', 9, 'Savage Blades', '🗡️', 3, { dmg: { flanking: 10, explosive: 8, wingclip: 10, netshot: 10 } }, 'Flanking Strike, Explosive Shot, Wing Clip and Barbed Net deal {10}% more.'),
      tl('sv_scars', 10, 'Battle Scars', '🩹', 2, { dr: 3, crit: 1 }, 'Take {3}% less damage; +{1}% critical strike chance.'), tl('sv_apex', 11, 'Apex Predator', '👑', 1, { agi: 8, crit: 4 }, () => '+8% Agility and +4% critical strike chance.')],
    wild: [tl('wd_bloom', 7, 'Wild Bloom', '🌸', 3, { dot: 8 }, 'Damage over time effects deal {8}% more.'), tl('wd_kinship', 7, 'Kinship', '🐾', 3, { ap: 4 }, '+{4}% attack power.'),
      tl('wd_roots', 8, 'Deep Roots', '🌳', 2, { sta: 5 }, '+{5}% Stamina.'), tl('wd_storm', 8, 'Thornstorm', '🌵', 1, {}, () => 'Ability: a storm of thorns around your target.', 'thornstorm'),
      tl('wd_fury', 9, 'Nature\'s Fury', '🍃', 3, { dmg: { natureswrath: 10, thorns: 10, thornstorm: 10, bramble: 10 } }, 'Nature\'s Wrath, Thornlash, Thornstorm and Bramble Field deal {10}% more.'),
      tl('wd_swift', 10, 'Swiftness of the Wild', '🦌', 2, { haste: 3, regen: 10 }, '+{3}% haste and +{10}% focus regeneration.'), tl('wd_elder', 11, 'Elder of the Grove', '👑', 1, { ap: 8, dot: 15 }, () => '+8% attack power; damage over time effects deal 15% more.')],
  },
  mage: {
    fire: [tl('fi_hotstreak', 7, 'Hot Streak', '🔥', 3, { crit: 1.5 }, '+{1.5}% critical strike chance.'), tl('fi_kindle', 7, 'Kindling', '🪵', 3, { sp: 3 }, '+{3}% spell power.'),
      tl('fi_pyro', 8, 'Pyromaniac', '💥', 2, { critDmg: 12 }, 'Critical strikes deal {12}% more damage.'), tl('fi_phoenix', 8, 'Phoenix Flames', '🐦‍🔥', 1, {}, () => 'Ability: fiery wings strike your target and enemies near it.', 'phoenix'),
      tl('fi_firestorm', 9, 'Firestorm', '🌋', 3, { dmg: { fireball: 8, pyroblast: 8, flamestrike: 8, phoenix: 8 }, dot: 5 }, 'Fireball, Pyroblast, Flamestrike and Phoenix Flames deal {8}% more; burning +{5}%.'),
      tl('fi_blazing', 10, 'Blazing Soul', '❤️‍🔥', 2, { haste: 3, sta: 3 }, '+{3}% haste and Stamina.'), tl('fi_sunking', 11, 'Sun King\'s Blessing', '👑', 1, { sp: 10, crit: 3 }, () => '+10% spell power and +3% critical strike chance.')],
    frost: [tl('fr_icy', 7, 'Icy Veins', '🧊', 3, { haste: 2 }, '+{2}% haste.'), tl('fr_frostbite', 7, 'Frostbite', '❄️', 3, { sp: 3 }, '+{3}% spell power.'),
      tl('fr_shatter', 8, 'Brain Freeze', '🥶', 2, { critDmg: 12 }, 'Critical strikes deal {12}% more damage.'), tl('fr_spike', 8, 'Glacial Spike', '🧊', 1, {}, () => 'Ability: a massive ice spike that freezes the target.', 'glacial'),
      tl('fr_winter', 9, 'Bone Chilling', '🌨️', 3, { dmg: { frostbolt: 8, icelance: 10, blizzard: 8, glacial: 8 } }, 'Frostbolt, Ice Lance, Blizzard and Glacial Spike deal {8}% more.'),
      tl('fr_armor', 10, 'Ice Armour', '🛡️', 2, { dr: 3, sta: 3 }, 'Take {3}% less damage; +{3}% Stamina.'), tl('fr_lord', 11, 'Lord of Winter', '👑', 1, { sp: 10, crit: 3 }, () => '+10% spell power and +3% critical strike chance.')],
    arcane: [tl('ar_resonance', 7, 'Resonance', '🔔', 3, { int: 3 }, '+{3}% Intellect.'), tl('ar_charge', 7, 'Arcane Charge', '⚡', 3, { haste: 2 }, '+{2}% haste.'),
      tl('ar_amplify', 8, 'Amplification', '📢', 2, { critDmg: 12 }, 'Critical strikes deal {12}% more damage.'), tl('ar_orb', 8, 'Arcane Orb', '🔮', 1, {}, () => 'Ability: an orb hits your target and 3 enemies near it.', 'arcorb'),
      tl('ar_overflow', 9, 'Overflowing Power', '✨', 3, { dmg: { arcanemissiles: 10, arcanebarrage: 8, arcaneblast: 8, arcorb: 8 } }, 'Arcane Missiles, Barrage, Blast and Orb deal {8}% more.'),
      tl('ar_mastery', 10, 'Mana Mastery', '🔵', 2, { regen: 15, sp: 3 }, '+{15}% mana regeneration and +{3}% spell power.'), tl('ar_archon', 11, 'Archmage', '👑', 1, { sp: 10, int: 5 }, () => '+10% spell power and +5% Intellect.')],
  },
  cleric: {
    holy: [tl('ho_grace', 7, 'Divine Grace', '✨', 3, { heal: 3 }, 'Your heals are {3}% stronger.'), tl('ho_hymn', 7, 'Lightwell Hymn', '🎶', 3, { haste: 2 }, '+{2}% haste.'),
      tl('ho_blessed', 8, 'Blessed Recovery', '💛', 2, { int: 4 }, '+{4}% Intellect.'), tl('ho_star', 8, 'Divine Star', '✴️', 1, {}, () => 'Ability: a star of light heals your whole group.', 'divinestar'),
      tl('ho_empower', 9, 'Empowered Healing', '🌟', 3, { heal: 4, regen: 10 }, 'Heals +{4}% and +{10}% mana regeneration.'), tl('ho_spirit', 10, 'Spirit of Redemption', '👼', 2, { sta: 4, crit: 2 }, '+{4}% Stamina and +{2}% critical strike chance.'),
      tl('ho_saint', 11, 'Saint', '👑', 1, { heal: 12, int: 5 }, () => 'Heals +12% and +5% Intellect.')],
    discipline: [tl('di_aegis', 7, 'Divine Aegis', '🔆', 3, { heal: 3 }, 'Your heals and shields are {3}% stronger.'), tl('di_will', 7, 'Indomitable Will', '🛡️', 3, { sta: 4 }, '+{4}% Stamina.'),
      tl('di_reflect', 8, 'Reflective Shield', '🪞', 2, { dr: 3 }, 'Take {3}% less damage.'), tl('di_atone', 8, 'Atonement Shield', '🔰', 1, {}, () => 'Ability: a strong shield on your target.', 'atonement'),
      tl('di_focus', 9, 'Focused Mind', '🧠', 3, { int: 3, haste: 2 }, '+{3}% Intellect and +{2}% haste.'), tl('di_power', 10, 'Power Infusion', '💫', 2, { heal: 4, regen: 10 }, 'Heals +{4}% and +{10}% mana regeneration.'),
      tl('di_sentinel', 11, 'Sentinel of Light', '👑', 1, { heal: 10, dr: 5 }, () => 'Heals +10% and take 5% less damage.')],
    shadow: [tl('sh_dark', 7, 'Dark Thoughts', '🌑', 3, { sp: 3 }, '+{3}% spell power.'), tl('sh_madness', 7, 'Madness', '😵', 3, { crit: 1.5 }, '+{1.5}% critical strike chance.'),
      tl('sh_torment', 8, 'Torment', '🌀', 2, { dot: 10 }, 'Damage over time effects deal {10}% more.'), tl('sh_void', 8, 'Void Bolt', '🟣', 1, {}, () => 'Ability: an instant bolt of void energy.', 'voidbolt'),
      tl('sh_insanity', 9, 'Insanity', '🧠', 3, { dmg: { mindblast: 8, mindsear: 8, voidbolt: 8, vampiric: 8 } }, 'Mind Blast, Mind Sear, Void Bolt and Vampiric Touch deal {8}% more.'),
      tl('sh_dispersion', 10, 'Dispersion', '💨', 2, { dr: 3, haste: 2 }, 'Take {3}% less damage; +{2}% haste.'), tl('sh_voidlord', 11, 'Voidlord', '👑', 1, { sp: 10, crit: 3 }, () => '+10% spell power and +3% critical strike chance.')],
  },
};
const SIGNATURE_20 = { weapons: 'ravager', fury: 'odyn', bulwark: 'unyielding', marksman: 'rainofdeath', survival: 'mongoose', wild: 'spiritwild', fire: 'inferno', frost: 'iceage', arcane: 'arcsurge', holy: 'salvation', discipline: 'rapture', shadow: 'shadowcrash' };
for (const cls in DEEP) for (const tree in DEEP[cls]) { CLASS_TREES[cls][tree].talents.push(...DEEP[cls][tree]); CLASS_TREE_SKILLS[cls][tree].push([SIGNATURE_20[tree], 20]); }
const TALENT_TIERS = 11;

// gear adjectives for the high zones
const ITEM_ADJ_BY = [
  [41, { 0: ['Blighted', 'Ruined'], 1: ['Bastion', 'Dreadlands'], 2: ['Lightforged', 'Wardbound', 'Dreadwalker\'s'], 3: ['Eclipse', 'Kingslayer\'s', 'Abyssal'], 4: ['Doomforged', 'Malgrath\'s', 'Eternal'] }],
  [31, { 0: ['Waterlogged', 'Mossy'], 1: ['Stilthaven', 'Marsh'], 2: ['Vinewoven', 'Mirewalker\'s', 'Sporeproof'], 3: ['Sunken', 'Tidecaller\'s', 'Bogwarden'], 4: ['Primeval', 'Bogfather'] }],
  [21, { 0: ['Frostbitten', 'Brittle'], 1: ['Rimeholt', 'Northern'], 2: ['Frostforged', 'Glacial', 'Shiverpine'], 3: ['Rimeborn', 'Spireguard', 'Icebound'], 4: ['Kalthos', 'Winterheart'] }],
  [11, ITEM_ADJ_HI],
];
const adjFor = (ilvl, rarity) => { for (const [lv, T] of ITEM_ADJ_BY) if (ilvl >= lv && T[rarity]) return T[rarity]; return ITEM_ADJ[rarity]; };

// ===================== Professions =====================
// Gathering fills your materials pouch; crafting turns materials into gear, enchants, potions, gems and food.
// Skill goes from 0 to 300, five tiers of 60 (one per zone). Learn ranks in any town to raise the cap.
const PROFS = {
  mining: { name: 'Mining', icon: '⛏️', gather: true, desc: 'Mine ore veins found across every zone. Sometimes you find a raw gem.' },
  herbalism: { name: 'Herbalism', icon: '🌿', gather: true, desc: 'Pick herbs that grow in the wild, for Alchemy.' },
  skinning: { name: 'Skinning', icon: '🔪', gather: true, desc: 'Skin the beasts you kill for leather (automatic).' },
  fishing: { name: 'Fishing', icon: '🎣', gather: true, desc: 'Fish the bubbling pools along lake shores, for Cooking.' },
  armorcraft: { name: 'Armorcrafting', icon: '🛡️', desc: 'Forge armour for your class from ore and leather. Crafted pieces have gem sockets.' },
  weaponcraft: { name: 'Weaponcrafting', icon: '⚔️', desc: 'Forge weapons and off-hands, plus sharpening stones.' },
  enchanting: { name: 'Enchanting', icon: '✨', desc: 'Enchant your gear with lasting bonuses, using dust and shards from salvaging.' },
  alchemy: { name: 'Alchemy', icon: '⚗️', desc: 'Brew stronger healing potions, mana potions and long-lasting elixirs and flasks.' },
  gemcraft: { name: 'Gemcrafting', icon: '💎', desc: 'Cut raw gems into stat gems and set them in sockets. Also drills new sockets.' },
  cooking: { name: 'Cooking', icon: '🍲', desc: 'Cook fish and meat into food that gives a big Well Fed bonus for an hour.' },
};
const PROF_RANKS = [
  { name: 'Apprentice', cap: 60, lvl: 1, cost: 10 }, { name: 'Journeyman', cap: 120, lvl: 10, cost: 120 }, { name: 'Expert', cap: 180, lvl: 20, cost: 600 },
  { name: 'Artisan', cap: 240, lvl: 30, cost: 1800 }, { name: 'Master', cap: 300, lvl: 40, cost: 4500 },
];
const PROF_ZONE_TIER = { thornvale: 1, emberreach: 2, frostspire: 3, mirewood: 4, dreadlands: 5 };
const TIER_REQ = t => (t - 1) * 60;
const ORE = ['Copper', 'Iron', 'Mithril', 'Rimesilver', 'Obsidium'], HERB = ['Sunleaf', 'Emberroot', 'Frostbloom', 'Mirelotus', 'Dreadcap'], LEATHER = ['Light', 'Medium', 'Heavy', 'Thick', 'Dreadhide'];
const FISH = ['Brightfin Trout', 'Ember Eel', 'Icefin Salmon', 'Mire Catfish', 'Gloomscale Pike'], GEM = ['Tigerseye', 'Citrine', 'Aquamarine', 'Jade', 'Starfire Diamond'];
for (let t = 1; t <= 5; t++) Object.assign(MATS, {
  ['ore' + t]: { name: `${ORE[t - 1]} Ore`, icon: '🪨', tier: t, prof: 'mining' }, ['herb' + t]: { name: HERB[t - 1], icon: '🌿', tier: t, prof: 'herbalism' },
  ['hide' + t]: { name: `${LEATHER[t - 1]} Leather`, icon: '🟫', tier: t, prof: 'skinning' }, ['meat' + t]: { name: ['Stringy', 'Tender', 'Frosty', 'Marsh', 'Dread'][t - 1] + ' Meat', icon: '🍖', tier: t, prof: 'skinning' },
  ['fish' + t]: { name: FISH[t - 1], icon: '🐟', tier: t, prof: 'fishing' }, ['gem' + t]: { name: `Rough ${GEM[t - 1]}`, icon: '💠', tier: t, prof: 'mining' },
});
// cut gems: type → stat (main = your class's main stat), values per tier
const GEM_CUTS = {
  bold: { name: 'Bold', stat: 'main', vals: [2, 4, 7, 11, 16], col: '#ff5a5a' }, solid: { name: 'Solid', stat: 'sta', vals: [3, 6, 10, 15, 22], col: '#5a9aff' },
  sharp: { name: 'Sharp', stat: 'crit', vals: [1, 1, 2, 2, 3], col: '#ffd23a' }, quick: { name: 'Quick', stat: 'haste', vals: [1, 1, 2, 2, 3], col: '#ffa23a' },
  rigid: { name: 'Rigid', stat: 'hit', vals: [1, 1, 2, 2, 3], col: '#c0c8d8' }, subtle: { name: 'Subtle', stat: 'dodge', vals: [1, 1, 2, 2, 3], col: '#5aff9a' },
  lucent: { name: 'Lucent', stat: 'spirit', vals: [2, 4, 7, 11, 16], col: '#d58cff' },
};
// enchants: where they go and what they give, per tier
const ENCHANTS = {
  might: { name: 'Might', slots: ['weapon'], stat: 'main', vals: [3, 6, 10, 15, 22] }, precision: { name: 'Precision', slots: ['weapon'], stat: 'crit', vals: [1, 1, 2, 3, 4] },
  fury: { name: 'Fury', slots: ['weapon', 'hands'], stat: 'haste', vals: [1, 1, 2, 3, 4] }, vitality: { name: 'Vitality', slots: ['chest', 'legs', 'head', 'feet', 'shield'], stat: 'sta', vals: [4, 8, 13, 19, 26] },
  power: { name: 'Power', slots: ['chest', 'legs', 'head', 'hands', 'feet'], stat: 'main', vals: [2, 5, 8, 12, 17] }, warding: { name: 'Warding', slots: ['shield', 'chest', 'feet'], stat: 'dodge', vals: [1, 1, 2, 2, 3] },
};
const TIER_NAME = ['Minor', 'Lesser', 'Greater', 'Superior', 'Major'];
// potions and food (consumables that stack in your bags)
const POTION_NAMES = ['Healing Draught', 'Greater Healing Potion', 'Superior Healing Potion', 'Major Healing Potion', 'Titan\'s Healing Potion'];
for (let t = 2; t <= 5; t++) CONSUMABLES['potion' + t] = { name: POTION_NAMES[t - 1], icon: '🧪', heal: [0, 0.35, 0.45, 0.55, 0.65, 0.8][t], cd: 25, price: 0, sell: 6 * t, heal5: true, desc: `Restores ${Math.round([0, 0.35, 0.45, 0.55, 0.65, 0.8][t] * 100)}% of your health. Shares the potion cooldown.` };
for (let t = 1; t <= 5; t++) CONSUMABLES['mana' + t] = { name: `${TIER_NAME[t - 1]} Mana Potion`, icon: '🫙', mana: 0.25 + t * 0.07, cd: 25, price: 0, sell: 4 * t, desc: `Restores ${Math.round((0.25 + t * 0.07) * 100)}% of your mana or focus. Shares the potion cooldown.` };
const ELIXIRS = {
  might: { name: 'Elixir of Might', stat: 'str', cat: 'battle', vals: [4, 8, 14, 20, 30] }, agility: { name: 'Elixir of Agility', stat: 'agi', cat: 'battle', vals: [4, 8, 14, 20, 30] },
  intellect: { name: 'Elixir of Intellect', stat: 'int', cat: 'battle', vals: [4, 8, 14, 20, 30] }, fortitude: { name: 'Elixir of Fortitude', stat: 'sta', cat: 'guard', vals: [5, 10, 17, 25, 36] },
  defense: { name: 'Elixir of Defense', stat: 'armor', cat: 'guard', vals: [40, 90, 160, 240, 350] },
};
for (const k in ELIXIRS) for (let t = 1; t <= 5; t++) { const E = ELIXIRS[k], v = E.vals[t - 1];
  CONSUMABLES[`el_${k}${t}`] = { name: `${TIER_NAME[t - 1]} ${E.name}`, icon: E.cat === 'battle' ? '🧉' : '🍶', buff: `el_${k}${t}`, price: 0, sell: 5 * t, desc: `+${v} ${STAT_NAME[E.stat]} for 1 hour. One battle elixir and one guardian elixir can be active at once.` };
  BUFFS[`el_${k}${t}`] = { name: `${TIER_NAME[t - 1]} ${E.name}`, icon: E.cat === 'battle' ? '🧉' : '🍶', dur: 3600, add: { [E.stat]: v }, cat: E.cat }; }
// flasks: both elixir kinds at once, two hours, and they last through death
CONSUMABLES.flask_titan = { name: 'Flask of the Titans', icon: '⚱️', buff: 'flask_titan', price: 0, sell: 40, desc: '+45 Stamina and +120 armour for 2 hours. Counts as both elixirs and survives death.' };
CONSUMABLES.flask_power = { name: 'Flask of Supreme Power', icon: '⚱️', buff: 'flask_power', price: 0, sell: 40, desc: '+36 of your main stat for 2 hours. Counts as both elixirs and survives death.' };
Object.assign(BUFFS, { flask_titan: { name: 'Flask of the Titans', icon: '⚱️', dur: 7200, add: { sta: 45, armor: 120 }, cat: 'flask', keep: true }, flask_power: { name: 'Flask of Supreme Power', icon: '⚱️', dur: 7200, add: { main: 36 }, cat: 'flask', keep: true } });
// food: eaten out of combat like bread, Well Fed for an hour
const FOODS = [['Grilled Trout', 'fish1', 'meat1'], ['Spiced Ember Eel', 'fish2', 'meat2'], ['Salmon Chowder', 'fish3', 'meat3'], ['Swamp Stew', 'fish4', 'meat4'], ['Feast of the Dread', 'fish5', 'meat5']];
FOODS.forEach(([n], i) => { const t = i + 1, sta = [6, 12, 20, 30, 42][i], main = [3, 6, 10, 15, 22][i];
  CONSUMABLES['food' + t] = { name: n, icon: ['🐟', '🍢', '🥣', '🍲', '🍗'][i], food: true, buff: 'fed' + t, price: 0, sell: 3 * t, desc: `Eat out of combat to recover health; Well Fed: +${sta} Stamina and +${main} main stat for 1 hour.` };
  BUFFS['fed' + t] = { name: 'Well Fed', icon: '🍖', dur: 3600, add: { sta, main }, cat: 'food' }; });
BUFFS.wellfed.cat = 'food';
// sharpening stones (Weaponcrafting): +attack power or spell power for 1 hour
for (let t = 1; t <= 5; t++) { CONSUMABLES['stone' + t] = { name: `${TIER_NAME[t - 1]} Whetstone`, icon: '🪨', buff: 'stone' + t, price: 0, sell: 3 * t, desc: `Sharpen or rune your weapon: +${5 * t}% attack and spell power for 1 hour.` };
  BUFFS['stone' + t] = { name: `${TIER_NAME[t - 1]} Whetstone`, icon: '🪨', dur: 3600, apMult: 0.05 * t, spMult: 0.05 * t, cat: 'stone' }; }
