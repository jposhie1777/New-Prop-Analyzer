'use strict';
// Order follows each texture sheet. Duplicate keys are alternate poses.
const BattleArt = {
  sheets: {"dawn":["militia","longbow","knight","lancer","seraph","pikeman","javelineer","masterbow","duelist","royalguard","shocktrooper","grandknight","paladin","sylph","sungryphon","bandit"],
    "grave":["skelarcher","necrophage","ghast","spectre","boneknight","ancientlich","darksorcerer","bonedragon","harbinger","bat"],
    "iron":["goblin","brute","boar","shaman","roc","impaler","pillager","orcwarrior","orcarcher","gobknight","direwolver","lobber","trollwarrior","wyvern","greattroll","wolf"],
    "sylvan":["elfarcher","elffighter","elfshaman","elfrider","wose","marksman","elfranger","elfhero","elfcaptain","druid","sorceress","outrider","avenger","ancientwose","woseshaman","spider"],
    "dwarf":["dwguard","thunderer","dwfighter","runesmith","gryphonrider","stalwart","sentinel","thunderguard","dragonguard","steelclad","berserker","runemaster","arcanister","gryphonmaster","dwlord","scorpion"],
    "drake":["skirmisher","augur","clasher","drakefighter","inferno","ambusher","spearthrower","soothsayer","oracle","enforcer","arbiter","drakewarrior","burner","armageddon","hurricane","dragon"],
    "dune":["dsoldier","dskirm","drider","dburner","wyvernrider","spearguard","dswordsman","strider","falconer","cataphract","horsearcher","scorcher","firetrooper","sunderer","skyhunter","treant"],
    "crypt":["skeleton","ghoul","wraith","lich","vampire","revenant","bear","bear","bear"]},
  locations: new Map(),
  async image(name) {
    const img = new Image();
    img.src = 'art/battle/' + name + '.webp';
    try { await img.decode(); return img; }
    catch (err) { console.warn('Using original battle art for', name, err); return null; }
  },
  async load(b) {
    // Keep only the crops required by this encounter. Fights never wait on downloads.
    const requested = new Map(), poses = new Map();
    for (const st of b.stacks) {
      const choices = this.locations.get(st.u);
      if (!choices) continue;
      const count = poses.get(st.u) || 0;
      poses.set(st.u, count + 1);
      const [sheet, index] = choices[count % choices.length];
      if (!requested.has(sheet)) requested.set(sheet, new Map());
      const cells = requested.get(sheet);
      if (!cells.has(index)) cells.set(index, []);
      cells.get(index).push(st);
    }
    await Promise.all([...requested].map(async ([sheet, cells]) => {
      const img = await this.image(sheet);
      if (!img) return;
      const cols = sheet === 'crypt' ? 3 : 4, size = img.width / cols;
      for (const [idx, stacks] of cells) {
        const figure = document.createElement('canvas');
        figure.width = figure.height = size;
        const ctx = figure.getContext('2d');
        ctx.drawImage(img, idx % cols * size, Math.floor(idx / cols) * size, size, size, 0, 0, size, size);
        const mask = document.createElement('canvas');
        mask.width = mask.height = size;
        const m = mask.getContext('2d');
        m.drawImage(figure, 0, 0); m.globalCompositeOperation = 'source-in';
        m.fillStyle = '#fff'; m.fillRect(0, 0, size, size);
        const shade = document.createElement("canvas");
        shade.width = shade.height = size;
        const dark = shade.getContext("2d");
        dark.drawImage(mask,0,0); dark.globalCompositeOperation = "source-in";
        dark.fillStyle="#1b1722"; dark.fillRect(0,0,size,size);
        for (const st of stacks) { st.figure = figure; st.mask = mask; st.shade = shade; }
      }
    }));
  }
};
for (const [sheet, units] of Object.entries(BattleArt.sheets)) {
  units.forEach((id, index) => {
    if (!BattleArt.locations.has(id)) BattleArt.locations.set(id, []);
    BattleArt.locations.get(id).push([sheet,index]);
  });
}
