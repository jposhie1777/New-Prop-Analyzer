import * as T from 'three';
import { mergeGeometries } from '../../aldenmere3d/lib/utils/BufferGeometryUtils.js';

// Build one reusable animated template per species and palette.
const library = new Map();
const hide = new T.MeshStandardMaterial({vertexColors:true, roughness:.84});
const ink=0x201926, ivory=0xffedc1;
function part(parent,name,x,y,z,draw){
  const shapes=[];
  function add(g,c){
    if(g.index) g=g.toNonIndexed();
    g.deleteAttribute('uv');
    const pos=g.attributes.position, col=new T.Color(c), rgb=[];
    for(let i=0;i<pos.count;i++){
      const k=.94+.19*Math.tanh(pos.getY(i)*6)+.055*Math.sin(pos.getZ(i)*47+pos.getX(i)*16);
      rgb.push(col.r*k,col.g*k,col.b*k);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    shapes.push(g);
  }
  function oval(c,x,y,z,a,b,d,pitch=0){
    add(new T.IcosahedronGeometry(1,1).scale(a,b,d).rotateX(pitch).translate(x,y,z),c);
  }
  function taper(c,a,b,r,t=.002){
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const g=new T.CylinderGeometry(t,r,start.distanceTo(end),8);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),end.clone().sub(start).normalize()));
    add(g.translate(...start.lerp(end,.5).toArray()),c);
  }
  function split(){
    const chest=new T.Mesh(mergeGeometries(shapes),hide);
    chest.name='Shoulders';
    parent.add(chest);
    shapes.length=0;
  }
  draw(oval,taper,split);
  const m=new T.Mesh(mergeGeometries(shapes),hide);
  m.name=name;m.position.set(x,y,z);parent.add(m);return m;
}

export function bestiary(e,L){
  if(e.kind!=='mob')return;
  const key=e.type, spider=/^(spider|webspinner|silkmother|arachnis|broodkeeper|webweaver)$/.test(key);
  const bear=key==='bear'||key==='frostclaw', boar=key==='boar';
  if(!spider&&!bear&&!boar&&L.m!=='wolf')return;
  if(library.has(key))return library.get(key);
  const root=new T.Group(), rig=new T.Group();rig.name='Rig';root.add(rig);
  const frost=/frost/.test(key), fur=frost?0xabbfd3:bear?0x553329:boar?0x694434:key==='plaguehound'?0x54664d:0x657185;
  const mane=frost?0xebffff:bear?0x966549:boar?0x39242a:0xc6c8be;
  const gem=({arachnis:0xffaa33,webspinner:0x94ff52,webweaver:0x65bdff,broodkeeper:0xf59349})[key]||0xff344a;
  const legs=[];
  if(spider){
    part(rig,'Shell',0,.46,0,(o,t)=>{
      const queen=key==='silkmother'||key==='arachnis';
      o(queen?0x602344:key==='webspinner'?0x254138:0x382044,0,.11,-.32,.39,queen?.48:.36,.5);
      if(queen) for(let i=-2;i<=2;i++)t(ivory,[i*.12,.33,-.42],[i*.22,.84-Math.abs(i)*.11,-.65],.075);
      if(key==='broodkeeper')for(let i=-1;i<=1;i++)o(0xe6bd94,i*.17,.4,-.46,.12,.16,.14);
      o(ink,0,0,.08,.29,.24,.31);
      for(const s of [-1,1]){
        for(let i=0;i<3;i++)t(gem,[0,.48-i*.024,-.32+i*.11],[s*.26,.38-i*.035,-.41+i*.11],.036,.02);
        t(0x693658,[s*.25,.17,-.38],[s*.44,.48,-.62],.11);
      }
    });
    part(rig,'Skull',0,.45,.38,(o,t)=>{
      o(0x472958,0,0,0,.245,.21,.22);
      for(const s of [-1,1]){
        for(let i=0;i<3;i++)o(gem,s*(.065+i*.06),.065+i*.025,.21-i*.043,.05-i*.009,.05-i*.009,.04);
        t(ivory,[s*.13,-.04,.14],[s*.09,-.25,.31],.062);
      }
    });
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const d=i-1.5;
      legs.push(part(rig,'Leg'+legs.length,s*.16,.43,d*.15,(o,t)=>{
        const knee=[s*(.64-Math.abs(d)*.09),.36,d*.31];
        t(0x53295f,[0,0,0],knee,.082,.055);
        o(gem,...knee,.065,.065,.065);
        t(ink,knee,[s*(.84-Math.abs(d)*.11),-.43,d*.44],.069);
      }));
    }
  }else{
    const heavy=bear||boar, h=boar?.46:.61;
    part(rig,'Shell',0,h,0,(o,t)=>{
      o(fur,0,.02,0,heavy?.34:.235,heavy?.36:.265,.63);
      o(fur,0,.09,.29,heavy?.36:.25,heavy?.4:.31,.35);
      o(mane,0,.07,.45,.218,.28,.17);
      if(!heavy) {
        o(0x424960,0,.164,-.025,.17,.15,.49,-.075);
        for(const side of [-1,1])for(let n=0;n<4;n++)
          t(mane,[side*.132,.17-n*.05,.396],[side*.277,.10-n*.07,.242],.095);
      }
      if(!heavy) {
        o(fur,0,-.08,-.73,.125,.135,.35,-.52);
        o(mane,0,-.225,-.96,.085,.09,.14,-.52);
      }
      if (bear) o(fur,0,.21,.18,.34,.32,.385);
      if(boar) for(let i=0;i<7;i++) {
        const z=.42-i*.115, y=(heavy?.43:.32)-i*.022;
        t(boar?mane:fur,[0,y-.08,z],[0,y+(boar?.16:.065),z-.16],.09);
      }
    });
    part(rig,'Skull',0,h+(boar?.045:.235),.56,(o,t)=>{
      o(fur,0,0,0,.235,.225,.25);
      o(mane,0,-.063,.192,.15,.12,.183);
      o(boar?0xc18b79:ink,0,-.04,.343,boar?.135:.09,.078,.053);
      for(const s of [-1,1]){
        if(bear){
          o(fur,s*.159,.182,-.04,.087,.094,.061);
          o(ink,s*.16,.187,.008,.055,.059,.024);
        }
        else t(fur,[s*.13,.117,-.042],[s*.195,boar?.29:.386,-.083],.116);
        if(!boar) o(fur,s*.128,.092,.145,.096,.039,.076);
        o(ink,s*.124,.041,.188,.052,.043,.036);
        o(frost?0x8ffaff:0xffbf39,s*.125,.044,.219,.022,.023,.015);
        if(boar)t(ivory,[s*.13,-.114,.196],[s*.226,.083,.301],.055);
        else if(!bear)t(mane,[s*.17,-.01,.012],[s*.29,-.166,-.12],.095);
      }
    });
    for(const s of [-1,1])for(const d of [-1,1]){
      legs.push(part(rig,'Leg'+legs.length,s*(heavy?.206:.144),h,d*.355,(o,t)=>{
        const joint=[0,-h*.55,d*.09];
        o(fur,0,-.06,0,heavy?.146:.1,.21,.145);
        t(fur,[0,0,0],joint,heavy?.156:.1,.072);
        t(fur,joint,[0,-h+.06,0],.081,.052);
        o(heavy?ink:mane,0,-h+.057,.047,.092,.067,.135);
      }));
    }
  }
  const animations=[],a={};
  function clip(name,seconds,tracks){
    a[name]=name;
    animations.push(new T.AnimationClip(name,seconds,tracks.map(([binding,values])=>
      new T.NumberKeyframeTrack(binding,values.map((_,i)=>seconds*i/(values.length-1)),values))));
  }
  clip('idle',2.5,[['Skull.rotation[x]',[0,-.09,0]],['Shell.scale[y]',[1,1.055,1]]]);
  for(const fast of [false,true]){
    const stride=fast?.68:.39;
    clip(fast?'run':'walk',fast?.38:.72,[
      ['Rig.position[y]',[0,.035,0,.035,0]],
      ...legs.map((leg,i)=>{
        const sign=((i+(i>=legs.length/2?1:0))%2)?1:-1;
        const k=sign*stride;
        return [leg.name+(spider?'.rotation[y]':'.rotation[x]'),[k,0,-k,0,k]];
      }),
      ...legs.map((leg,i)=>[leg.name+'.position[y]',[0,1,0,-1,0].map(x=>leg.position.y+Math.max(0,x*((i+(i>=legs.length/2?1:0))%2?1:-1))*.08)])
    ]);
  }
  clip('atk',.53,[['Rig.position[z]',[0,-.12,.27,.14,0]],['Skull.rotation[x]',[0,-.38,.28,0]]]);
  clip('hit',.27,[['Rig.position[z]',[0,-.14,0]]]);
  clip('death',.65,[['Rig.rotation[z]',[0,.5,1.51]],['Rig.position[y]',[0,.03,.27]]]);
  const src={scene:root,animations}, C={s:bear?1.56:boar?1.22:spider?1.02:1.09,a};
  const result={src,C}; library.set(key,result);return result;
}

// A folded mantle with a woven border, anchored to the upper spine.
const cloth=new Map();
export function mantle(obj,cls){
  let bone;
  obj.traverse(b=>{if(b.isBone && /Spine2$/.test(b.name))bone=b});
  if(!bone)return;
  let mat=cloth.get(cls);
  if(!mat){
    const cv=document.createElement('canvas');cv.width=256;cv.height=384;
    const c=cv.getContext('2d');
    c.fillStyle=({warrior:'#0d3584',ranger:'#17644c',mage:'#682f91',cleric:'#ebdba7'})[cls]||'#334668';
    c.fillRect(0,0,256,384);
    c.strokeStyle=cls==='cleric'?'#ac652b':'#ffd47c';c.lineWidth=7;c.strokeRect(10,8,236,364);
    c.translate(128,168);
    for(let i=0;i<8;i++){
      c.rotate(Math.PI/4);c.beginPath();c.moveTo(-8,-29);c.lineTo(0,i%2?-53:-82);c.lineTo(8,-29);c.stroke();
    }
    c.beginPath();c.arc(0,0,19,0,Math.PI*2);c.stroke();
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    mat=new T.MeshStandardMaterial({map,side:T.DoubleSide});cloth.set(cls,mat);
  }
  const geo=new T.PlaneGeometry(1,1,16,12),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),v=.5-p.getY(i);
    p.setXYZ(i,x*(.4+.23*v),.065-v*(.89-.25*x*x),-.115-.16*v+.026*Math.cos(26*x));
  }
  geo.computeVertexNormals();
  const cape=new T.Mesh(geo,mat);
  cape.castShadow=true;cape.receiveShadow=true;
  const s=bone.getWorldScale(new T.Vector3()).x;
  cape.scale.setScalar(1/s);
  cape.quaternion.copy(bone.getWorldQuaternion(new T.Quaternion()).invert());
  bone.add(cape);
  const q=cape.quaternion.clone();
  const carried=obj.getObjectByName('TravelShield');
  let crest;
  if(carried){
    // Reuse the equipped model so its appearance and scale stay consistent.
    crest=carried.clone(true);
    crest.name='BackMount';
    bone.add(crest);
    crest.scale.setScalar(.95/s);
    crest.position.set(0,-.19,-.154).multiplyScalar(1/s).applyQuaternion(q);
    crest.quaternion.copy(q);
    crest.rotateX(.18);
    crest.rotateY(Math.PI);
  }
  const up=new T.Vector3(), orientation=new T.Quaternion();
  const animate=(now,speed,riding,dead,fighting)=>{
    if(crest){carried.visible=fighting||riding||dead;crest.visible=!carried.visible;}
    cape.visible=!riding&&!dead;
    cape.quaternion.copy(q);
    // Cancel most of the forward lean during attacks so the hem hangs down.
    up.set(0,1,0).applyQuaternion(cape.getWorldQuaternion(orientation));
    const angle=Math.atan2(up.x*Math.sin(obj.parent.rotation.y)+up.z*Math.cos(obj.parent.rotation.y),up.y);
    cape.rotateX(-Math.max(-.55,Math.min(.95,angle))*.82+.018*Math.sin(now*.004)+Math.min(.18,speed*.04)*(.8+.2*Math.sin(now*.015)));
  };
  animate.dispose=()=>{geo.dispose()};return animate;
}

// Fit a short mantle and metal brooch to the animated collar of villagers.
const collars=new Map();
export function regalia(obj,e,L){
  if (e.kind==='mob'||e.kind==='npc') return costume(obj,e,L);
  if(e.kind!=='ally')return;
  let neck;
  obj.traverse(b=>{if(b.isBone && b.name==='Neck')neck=b});
  if(!neck)return;
  const color=({wizard:0x423780,ranger:0x23584d,cleric:0xd5c7a3,warrior:0x274a84,rogue:0x7d3449})[L.m]||0x804732;
  if(!collars.has(color)){
    const holder=new T.Group();
    part(holder,'Gorget',0,0,0,(o,t)=>{
      o(color,0,-.073,0,.278,.085,.174);
      for(const side of [-1,1]){
        o(color,side*.222,-.102,0,.113,.089,.142);
        o(0xdba554,side*.222,-.144,0,.115,.033,.145);
      }
      o(0xfac463,0,-.1,.179,.055,.065,.018);
      o(0x156767,0,-.1,.196,.032,.04,.012);
    });
    collars.set(color,holder);
  }
  const mantle=collars.get(color).clone();
  mantle.scale.setScalar(1/neck.getWorldScale(new T.Vector3()).x);
  mantle.quaternion.copy(neck.getWorldQuaternion(new T.Quaternion()).invert());
  neck.add(mantle);
}

// Shared head and torso details attach in the rig’s rest pose.
const outfits=new Map(), brass=0xe8af55, iron=0x394359;
const trades={
  brim:'hobb oswin pell quill fennick', bonnet:'gamlin tobias orm mags edda',
  turban:'odessa ylva jory wynn', hood:'sledder boatman ferry aldo corvus',
  mitre:'caelan seline elric', circlet:'maren jarl runa oriel',
  scout:'mira tess hilde tamsin', helm:'bram hale vorna bjorn thorne marshal valen'
};
const dyes=[0x245965,0x943448,0x405687,0x6c3b78,0x38704c,0xb45a28,0x633338,0x367b89];
// Keep material changes local to a variant, even when two rigs share a texture.
const patinas=new Map();
const finishes={
  shardling:0x83faff,carrion:0xb99c60,bloodwing:0xff6548,icetroll:0x68dbff,
  skarnbrute:0xab7966,grok:0x8cffac,krask:0xe28453,brakka:0x82aecf,
  blighthorror:0x7ec85b,abyssal:0x8c63df,warden:0x955476,pyreguard:0xff923a,
  morvaine:0xa673de,eleth:0x77ffcd,rimewraith:0x67dfff,voidstalker:0x9267ed,
  frostcaller:0x91ddff,ssarak:0x93d8a4,vosk:0xca73e8,flamecaller:0xff864c,
  vyraxis:0xd788ff,kalthos:0x6de0ea,twinfang:0xaa82ed,emberwing:0xff682e,
  seer:0xe4bc77,zethis:0x866cd6,malgrath:0xd45678,dreadking:0xff8c4d,
  hrodvar:0x73ccfa,oathbreaker:0xc45a67,valdris:0xaca1fe
};
function patina(obj,id){
  if(!finishes[id])return;
  obj.traverse(o=>{
    if(!o.isMesh||!o.material.color)return;
    const key=id+o.material.uuid;
    if(!patinas.has(key)){
      const m=o.material.clone(),ink=new T.Color(finishes[id]);
      m.color.multiply(ink.clone().lerp(new T.Color(1,1,1),.22));
      if(m.emissive)m.emissive.add(ink.multiplyScalar(.032));
      patinas.set(key,m);
    }
    o.material=patinas.get(key);
  });
}
function costume(obj,e,L){
  const npc=e.kind==='npc', id=npc?e.key:e.type, m=L.m;
  const head=obj.getObjectByName('Head');
  if(!head||m==='mushking'||m.startsWith('hero_'))return;
  if(!npc)patina(obj,id);
  const key=m+'/'+id;
  if(!outfits.has(key)){
    const trade=Object.keys(trades).find(k=>trades[k].split(' ').includes(id));
    const n=npc?Object.values(trades).join(' ').split(' ').indexOf(id):[...id].reduce((v,c)=>v*31+c.charCodeAt(0)>>>0,0);
    const dye=dyes[n%dyes.length]||iron;
    const frost=/frost|rime|ice|shard|hrod/.test(id), fire=/fire|flame|pyre|ash|ember|cinder|ignar|drakon/.test(id);
    const jewel=frost?0x8ffaff:fire?0xff7a2c:/vine|murk|mire|blight|croaker/.test(id)?0xb5ec58:[0xea445c,0x70dbcd,0xbb82ff,0xffbb43][n%4];
    const holder=new T.Group();
    const human=['warrior','rogue','monk','wizard','cleric','ranger'].includes(m);
    const style=trade||(human?({warrior:'helm',rogue:'hood',monk:'band',wizard:'circlet',cleric:'mitre'})[m]:m);
    part(holder,'Finery',0,0,0,(o,t,split)=>{
      const band=(c,h,r,b,w)=>t(c,[0,h,0],[0,h+w,0],r,b);
      if(human){
        const cloth=npc?dye:0x382535, trim=npc?brass:jewel;
        o(cloth,0,-.063,0,.29,.092,.2);
        for(const s of [-1,1]){
          o(npc?cloth:iron,s*.221,-.096,0,.11,.093,.145);
          o(npc?brass:trim,s*.221,-.139,0,.112,.025,.146);
        }
        o(brass,0,-.083,.2,.049,.063,.02);
        o(npc?dye:jewel,0,-.083,.217,.03,.041,.013);
        split();
        const y=m==='monk'?.29:.28;
        if(/jarl|bjorn|hobb|orm|boatman|ferry|oswin/.test(id)){
          const beard=/jarl|ferry|oswin/.test(id)?0xc5bbad:0x783e27;
          for(let i=-1;i<=1;i++)t(beard,[i*.08,.064,.145],[i*.054,-.106+Math.abs(i)*.055,.228],.075,.014);
        }
        if(/malgrath|seer|zethis|runa/.test(id)){
          band(cloth,y-.04,.317,.222,.04);
          t(cloth,[0,y,0],[.052,y+.303,-.077],.222,.074);
          t(cloth,[.052,y+.302,-.077],[.175,y+.354,-.14],.075);
          band(trim,y,.225,.205,.041);
        }else if(style==='brim'||style==='scout'){
          band(style==='brim'?0xc9924a:cloth,y-.04,style==='brim'?.35:.27,.21,.045);
          band(cloth,y,.208,.125,.126);
          band(brass,y,.212,.2,.025);
          o(ivory,.165,y+.109,.052,.035,.145,.028,-.48);
        }else if(['turban','bonnet','hood'].includes(style)){
          o(cloth,0,y-.018,-.025,.245,.153,.23);
          o(style==='bonnet'?ivory:cloth,.028,y+.084,-.036,.193,.12,.17);
          band(style==='hood'?0x553d35:brass,y-.045,.24,.235,.032);
          if(style==='turban')o(0x62e1cc,0,y,.222,.044,.068,.02);
          if(style==='hood')for(const s of [-1,1])o(0x97704e,s*.18,.155,0,.05,.12,.1);
        }else if(style==='helm'){
          o(iron,0,y-.036,0,.228,.16,.214);
          band(trim,y-.07,.224,.219,.033);
          if(/hale|marshal|hrodvar|dreadguard|bjorn/.test(id)){
            for(const side of [-1,1])for(let i=0;i<3;i++)
              t(trim,[side*.155,y-.043,0],[side*(.256+i*.04),y+.192-i*.067,-.112],.036);
          }else o(npc?cloth:jewel,0,y+.11,-.061,.044,.104,.235,.29);
          for(const s of [-1,1])o(iron,s*.17,.142,.09,.046,.107,.098);
        }else{
          band(style==='band'?dye:brass,y-.05,.214,.196,.066);
          if(style==='mitre')band(npc?ivory:iron,y,.194,.037,.24);
          if(style==='circlet')for(let i=-2;i<=2;i++)
            t(npc?brass:iron,[.09*i,y-.03,.17-i*i*.026],[.11*i,y+.16-.03*Math.abs(i),.19-i*i*.036],.046);
          o(trim,0,y,.205,.042,.062,.023);
        }
        return;
      }
      // Creature features are scaled relative to the head pivot of each rig.
      const h=({orc:.42,orc2:.32,yeti:.3,tribal:.42,ghost:.31,ghostskull:.3,frog:.19,demon:.23,bluedemon:.21,dragon:.52,fox:.1,bull:.08,hywirl:.09,goblin:.3})[m]||.25;
      const k=m==='dragon'?2.15:m==='fox'||m==='hywirl'?.6:1;
      const massive=/king|gorr|grok|krask|zarvox|vyraxis|nihilor|colossus|gulper|morvaine|ssarak|thrax|brakka/.test(id);
      if(['orc','orc2','yeti','demon','bluedemon','dragon'].includes(m)){
        const armor=massive?brass:frost?0x72a8cd:fire?0x993729:iron;
        if(m!=='dragon'){
          for(const side of [-1,1]){
              const x=side*.305*k;
              o(armor,x,-.108*k,-.056*k,.202*k,.146*k,.21*k);
              o(iron,x,-.16*k,-.056*k,.209*k,.115*k,.218*k);
              if(massive||n%3===1)t(ivory,[x,-.08*k,0],[side*.59*k,.18*k,-.11*k],.088*k);
          }
          split();
        }
        if(massive||m==='dragon')for(let i=-1;i<=1;i++)
          t(armor,[.095*i*k,h-.1*k,0],[.22*i*k,h+(.32-.11*Math.abs(i))*k,-.24*k],.078*k);
      }
      const count=massive?3:1+n%2;
      if(/grok|krask|colossus|nihilor|zarvox/.test(id)){
        for(let i=0;i<5;i++)
          t(i%2?iron:jewel,[0,h-.1,-i*.059],[0,h+.34-i*.047,-i*.114],.09);
      }
      for(const s of [-1,1]){
        if(m==='hywirl'){
          const wing=id==='bloodwing'?0xa62240:id==='carrion'?0x776344:0x80c9ef;
          if(id==='carrion'){
            o(wing,s*.19,.036,-.06,.13,.18,.23,-.67);
            t(ivory,[s*.064,.02,.16],[s*.068,-.18,.29],.04);
          }
          if(id==='shardling')t(0x96faff,[s*.05,.054,0],[s*.18,.39,-.12],.078);
          for(let i=0;i<(id==='carrion'?2:4);i++)
            t(wing,[s*.075,0,-.04],[s*(.53-i*.07),.24-i*.053,-.22-i*.1],.078);
          t(jewel,[s*.045,.04,.09],[s*.13,.21,.21],.028);
        }else if(m==='frog'){
          for(let i=0;i<count+1;i++)t(jewel,[s*.19,.06-i*.055,.03],[s*(.43-i*.032),h-i*.115,-.08],.065);
          o(0x495336,s*.115,h-.05,.095,.09,.077,.087);
        }else if(m==='tribal'||m==='ghost'||m==='ghostskull'){
          if(/vinecaller|ssarak|morvaine|soulreaver/.test(id))
            for(let i=0;i<3;i++)o(i%2?iron:jewel,s*(.23+.032*i),h-.23-.12*i,-.09,.076,.156,.082,.37);
          for(let i=0;i<count+1;i++)
            t(i%2?ivory:jewel,[s*.11,h-.17,0],[s*(.18+i*.116),h+.24-i*.086,-.13],.058);
        }else{
          for(let i=0;i<count;i++){
            const base=[s*.13*k,h-.13*k,-i*.09*k],bend=[s*(.31+i*.043)*k,h-.067*k,-i*.16*k];
            t(frost?0x4697b9:iron,base,bend,.098*k,.062*k);
            t(i===0?jewel:ivory,bend,[s*(.36+i*.075)*k,h+(.2-i*.064)*k,-(.15+i*.16)*k],.063*k);
          }
        }
      }
      if(m!=='hywirl'&&m!=='frog'){
        o(iron,0,h-.093*k,.021*k,.234*k,.09*k,.205*k);
        o(jewel,0,h-.055*k,.212*k,.046*k,.077*k,.041*k);
      }
    });
    outfits.set(key,holder);
  }
  const gear=outfits.get(key).clone();
  gear.scale.setScalar((L.size?.[0]||1)/head.getWorldScale(new T.Vector3()).x);
  gear.quaternion.copy(head.getWorldQuaternion(new T.Quaternion()).invert());
  head.add(gear);
  const shoulders=gear.getObjectByName('Shoulders'),body=obj.getObjectByName('Body');
  if(shoulders&&body)body.attach(shoulders);
}

// Bounded set of reusable scenery variants. Coordinates stay in asset space.
const scenery=new Map();
export function landscape(root,name,x,y){
  const v=Math.abs(Math.round(x*13+y*7))%4, key=name+v;
  if(scenery.has(key)){root.add(scenery.get(key).clone());return;}
  const wood=0x70432a, moss=[0x648537,0x778538,0x487344,0x62743a][v],stone=0x777468;
  function garden(o,t,x,z,size){
    for(let i=0;i<6;i++){
      const a=i*2.4+v,dx=Math.sin(a)*size,dz=Math.cos(a)*size;
      o(i%2?stone:moss,x+dx*.59,.075*size,z+dz*.59,.33*size,.22*size,.28*size);
      t(i%2?0x97ae46:moss,[x,0,z],[x+dx,.43*size+i*.067*size,z+dz],size*.127);
    }
  }
  let draw;
  if(name==='windmill_blades')draw=(o,t)=>{
    for(let i=0;i<4;i++){
      const dx=Math.cos(i*Math.PI/2),dz=Math.sin(i*Math.PI/2);
      for(const r of [1.52,2.45,3.38,4.32])
        t(wood,[dx*r,dz*r,.09],[dx*r-dz*.45,dz*r+dx*.45,.09],.046,.046);
      t(wood,[dx*1.52-dz*.45,dz*1.52+dx*.45,.09],[dx*4.32-dz*.45,dz*4.32+dx*.45,.09],.04,.04);
    }
    o(brass,0,0,.15,.33,.33,.15);
  };
  else if(name==='lamp')draw=(o,t)=>{
    garden(o,t,0,.03,.38);
    for(let i=0;i<3;i++)t(brass,[0,.23+i*.135,0],[0,.28+i*.135,0],.092,.092);
  };
  else if(name==='oak_big')draw=(o,t)=>{
    for(let i=0;i<7;i++){
      const a=i*2.4+v,dx=Math.cos(a),dz=Math.sin(a);
      t(wood,[0,1.21,0],[dx*1.45,.02,dz*1.45],.29,.082);
      t(wood,[0,1.84,0],[dx*1.87,3.93,dz*1.87],.19,.084);
      o([0x57772f,moss,0x88a13d][i%3],dx*1.83,3.91+.34*Math.sin(3*a),dz*1.83,1.16,.94,1.22);
    }
    garden(o,t,.47,.57,.77);
  };
  else if(['rock_big','ruin_wall','ruin_pillar','fence','palisade','well','mage_tower','windmill','stable','props'].includes(name))draw=(o,t)=>{
    const wide=['fence','palisade','ruin_wall','stable'].includes(name);
    const radius=['windmill','mage_tower'].includes(name)?2.04:name==='well'?1.11:name==='rock_big'?.94:.54;
    for(const s of [-1,1]){
      garden(o,t,s*(wide?2.12:radius*.76),wide?.26:radius*.68,.53+.08*v);
      if(name==='ruin_pillar')for(let i=0;i<11;i++){
        const a=.42*i+v;
        o(moss,Math.sin(a)*.43,.21*i+.26,Math.cos(a)*.43,.17,.18,.15);
      }
      if(name==='rock_big')o(moss,s*.29,.86,-.07,.55,.18,.42);
    }
  };
  else if(name==='crystal_cluster')draw=(o,t)=>{
    for(let i=0;i<9;i++){
      const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a);
      o(iron,dx*.78,.12,dz*.78,.33,.24,.29);
      t(i%2?0x9871e3:0xffc6ff,[.69*dx,.12,.69*dz],[1.07*dx,.53+.14*(i%3),1.07*dz],.116);
    }
  };
  else if(name.startsWith('tent'))draw=(o,t)=>{
    for(const s of [-1,1]){
      t(wood,[s*2.08,2.26,0],[s*2.08,.02,0],.058,.083);
      for(const d of [-1,1]){
        t(ivory,[s*2.08,2.28,0],[s*2.22,0,d*2.02],.036,.036);
        t(wood,[s*2.22,0,d*2.02],[s*2.28,.43,d*2.02],.064,.051);
      }
    }
    garden(o,t,-1.94,1.75,.46);
  };
  else if(name.startsWith('house_'))draw=(o,t)=>{
    const z=name==='house_green'?2.77:2.89;
    for(const s of [-1,1]){
      garden(o,t,s*2.61,z,.66);
      t(wood,[s*1.15,.05,z],[s*1.15,2.45,z],.074,.074);
      o(0xffc75b,s*1.15,2.09,z+.1,.12,.21,.12);
      t(iron,[s*1.15,2.24,z+.1],[s*1.15,2.44,z+.1],.196,.056);
    }
  };
  else if(name==='crate')draw=(o,t)=>{
    for(const s of [-1,1]){
      t(wood,[-.37,.05,s*.416],[.37,.75,s*.416],.064,.064);
      t(iron,[s*.276,.811,-.414],[s*.276,.811,.414],.035,.035);
      for(const d of [-1,1])o(brass,s*.36,.4+.33*d,.445,.029,.029,.018);
    }
  };
  else if(name==='cart')draw=(o,t)=>{
    for(let i=0;i<3;i++){
      const x=(i-1)*.39;
      o(i===1?0xad7840:0xc8a16d,x,1.29,-.41,.31,.44,.39);
      t(wood,[x,1.65,-.41],[x,1.79,-.41],.066,.129);
    }
  };
  else if(name==='campfire'||name==='torch')draw=(o,t)=>{
    const fire=name==='campfire',y=fire?.21:2.12,r=fire?.32:.127;
    for(let i=0;i<5;i++){
      const dx=r*Math.sin(i*2.4),dz=r*Math.cos(i*2.4);
      if(fire)t(wood,[-dx*1.72,.11,-dz*1.72],[dx*1.72,.23,dz*1.72],.092,.095);
      t(i%2?0xff8629:0xffca43,[dx,y,dz],[dx*.65,y+r*(1.56+i*.21),dz*.3],r*.58);
    }
  };
  else if(name==='cocoon')draw=(o,t)=>{
    for(let i=0;i<6;i++)o(0xd3c7ae,0,.57+i*.17,0,.38,.052,.353,i%2?.28:-.18);
  };
  else return;
  const detail=part(root,'Detail',0,0,0,draw);
  detail.receiveShadow=true;
  scenery.set(key,detail.clone());
}
