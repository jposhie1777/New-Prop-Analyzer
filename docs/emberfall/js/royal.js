'use strict';
// Each faction sheet holds four heroes, fifteen recruits and one neutral.
const Royal = {
  roster: [["hero_dawn_0","hero_dawn_1","hero_dawn_2","hero_dawn_3","militia","longbow","knight","lancer","seraph","pikeman","javelineer","masterbow","duelist","royalguard","shocktrooper","grandknight","paladin","sylph","sungryphon","bandit"],
    ["hero_grave_0","hero_grave_1","hero_grave_2","hero_grave_3","skeleton","ghoul","wraith","lich","vampire","revenant","skelarcher","necrophage","ghast","spectre","boneknight","ancientlich","darksorcerer","bonedragon","harbinger","bat"],
    ["hero_iron_0","hero_iron_1","hero_iron_2","hero_iron_3","goblin","brute","boar","shaman","roc","impaler","pillager","orcwarrior","orcarcher","gobknight","direwolver","lobber","trollwarrior","wyvern","greattroll","wolf"],
    ["hero_sylvan_0","hero_sylvan_1","hero_sylvan_2","hero_sylvan_3","elfarcher","marksman","elfranger","elffighter","elfhero","elfcaptain","elfshaman","druid","sorceress","elfrider","outrider","avenger","wose","ancientwose","woseshaman","spider"],
    ["hero_dwarf_0","hero_dwarf_1","hero_dwarf_2","hero_dwarf_3","dwguard","stalwart","sentinel","thunderer","thunderguard","dragonguard","dwfighter","steelclad","berserker","runesmith","runemaster","arcanister","gryphonrider","gryphonmaster","dwlord","scorpion"],
    ["hero_drake_0","hero_drake_1","hero_drake_2","hero_drake_3","skirmisher","ambusher","spearthrower","augur","soothsayer","oracle","clasher","enforcer","arbiter","drakefighter","drakewarrior","burner","inferno","armageddon","hurricane","bear"],
    ["hero_dune_0","hero_dune_1","hero_dune_2","hero_dune_3","dsoldier","spearguard","dswordsman","dskirm","strider","falconer","drider","cataphract","horsearcher","dburner","scorcher","firetrooper","wyvernrider","sunderer","skyhunter","treant"]],
  portrait(id,name,cls) {
    if(id==='dragon')return '<span role="img" aria-label="Fire Dragon" class="pimg '+cls+'" style="background:center/cover url(art/royal/dragon.webp)"></span>';
    const sheet=this.roster.findIndex(row=>row.includes(id));
    if(sheet<0)return '';
    const n=this.roster[sheet].indexOf(id);
    const style='background-image:url(art/royal/'+FACTION_IDS[sheet]+'.webp);background-position:'+((n%4)*100/3)+'% '+(Math.floor(n/4)*25)+'%';
    return '<span role="img" aria-label="'+U.esc(name)+'" class="pimg painted '+cls+'" style="'+style+'"></span>';
  },
  skills:'offense archery armor leadership tactics command fury luck logistics scouting estates learning wisdom sorcery focus grace zeal necromancy darkritual warcry nature wildhunt runecraft mining dragonfire scales raider mirage bloodrage'.split(' '),
  spells:'firebolt heal bless shield weakness haste slow lightning raise deathcoil smite entangle runeshield firestorm sandstorm battlecry frost meteor benediction bloodfury'.split(' ').map(k=>'sp_'+k),
  ability(id){
    const spell=id.startsWith('sp_'),cols=spell?4:5;
    const i=(spell?this.spells:this.skills).indexOf(id);
    if(i<0)return '';
    const pos=(i%cols)*100/(cols-1)+'% '+Math.floor(i/cols)*100/cols+'%';
    return '<span aria-hidden="true" class="ability '+(spell?'spell-art':'skill-art')+'" style="background-position:'+pos+'"></span>';
  },
  icon(n,label=''){
    const i=typeof n==='number'?n:RES.indexOf(n);
    const pos=(i%4)*100/3+'% '+Math.floor(i/4)*100/3+'%';
    const aria=label||RES_NAME[n];
    return '<span class="glyph" '+(aria?'role="img" aria-label="'+aria+'"':'aria-hidden="true"')+' style="background-position:'+pos+'"></span>';
  },
  building(f,b){
    const key=({hall1:'bld_'+f+'1',hall2:'bld_'+f+'2',hall3:'town_'+f,fort1:'fort',fort2:'town_'+f+'2',
      fort3:'town_'+f,tavern:'bld_'+f+'3',market:'stable',silo:'mine_wood',special:'bld_'+f+'4',
      mage1:'art_tome',mage2:'art_staff',mage3:'art_orb',forge:'mine_ore',academy:'art_helm',temple:'shrine',
      treasury:'chest',tradeguild:'gold',lookout:'tower',waygate:'art_compass',muster:'art_banner',wonder:'art_crown'})[b];
    return this.thumb(key);
  },
  thumb(key){
    const image=Art.get('d:'+key);
    if(!image)return '';
    if(!this.thumbs.has(key)){
      const c=document.createElement('canvas');c.width=c.height=112;
      drawImg(c.getContext('2d'),image,56,108,106,104);
      this.thumbs.set(key,c.toDataURL());
    }
    return '<img class="pimg landmark" alt="" src="'+this.thumbs.get(key)+'">';
  },
  thumbs:new Map(),
  async load(art,onProgress){
    const icons=new Image();
    icons.src='art/royal/icons.webp';
    try{await icons.decode();this.icons=icons}catch(e){console.warn('Missing icons',e)}
    await Promise.all(FACTION_IDS.map(async id=>{
      const img=new Image();
      img.src='art/royal/'+id+'-city.webp';
      try {await img.decode();this[id]=img} catch(e){console.warn('Town backdrop unavailable',id)}
    }));
    const response=await fetch('art/royal/index.json');
    const packs=await response.json();
    let done=0;
    const total=packs.reduce((sum,p)=>sum+Object.keys(p.boxes).length,0);
    // Decode two atlases at a time to bound temporary memory on mobile.
    const queue=packs.slice();
    async function worker(){
      while(queue.length){
        const {file,boxes}=queue.shift();
        const image=new Image();
        image.src='art/royal/'+file;
        try {
          await image.decode();
          for(const [key,[x,y,w,h]] of Object.entries(boxes)){
            const tile=document.createElement('canvas');
            tile.width=w;tile.height=h;
            tile.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);
            art.imgs[key]=tile;
          }
        } catch(e){console.warn('Using individual textures for',file,e)}
        done+=Object.keys(boxes).length;
        if(onProgress)onProgress(done/total);
      }
    }
    await Promise.all([worker(),worker()]);
  }
};
