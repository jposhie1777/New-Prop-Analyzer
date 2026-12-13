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
  draw(oval,taper);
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
      o(0x382044,0,.11,-.32,.39,.36,.5);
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
    c.fillStyle=({warrior:'#174798',ranger:'#17644c',mage:'#682f91',cleric:'#ebdba7'})[cls]||'#334668';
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
    p.setXYZ(i,x*(.44+.36*v),.085-v*(1.08-.32*x*x),-.125-.225*v+.044*Math.cos(26*x));
  }
  geo.computeVertexNormals();
  const cape=new T.Mesh(geo,mat);
  cape.castShadow=true;cape.receiveShadow=true;
  const s=bone.getWorldScale(new T.Vector3()).x;
  cape.scale.setScalar(1/s);
  cape.quaternion.copy(bone.getWorldQuaternion(new T.Quaternion()).invert());
  bone.add(cape);
  const q=cape.quaternion.clone();
  const animate=(now,speed,riding,dead)=>{
    cape.visible=!riding&&!dead;
    cape.quaternion.copy(q);
    cape.rotateX(.03*Math.sin(now*.004)+Math.min(.47,speed*.09)*(.85+.15*Math.sin(now*.015)));
  };
  animate.dispose=()=>geo.dispose();return animate;
}

// Tile a high-frequency hand-drawn detail layer over the world colour map.
let detail;
export function meadow(mat,random){
  if(!detail){
    const cv=document.createElement('canvas');cv.width=cv.height=512;
    const c=cv.getContext('2d');
    c.fillStyle='#808080';c.fillRect(0,0,512,512);
    for(let i=0;i<17000;i++){
      const x=random()*512,y=random()*512,r=random();
      c.strokeStyle=random()<.5?'rgba(35,44,48,.42)':'rgba(245,235,195,.43)';
      c.lineWidth=.7+random()*1.6;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+random()*5-2.5,y-r*6);c.stroke();
    }
    for(let i=0;i<570;i++){
      const x=random()*512,y=random()*512,r=1+random()**3*6;
      c.beginPath();c.ellipse(x,y,r,r*.65,random()*3,0,Math.PI*2);
      c.fillStyle='rgba(40,34,42,.52)';c.fill();
      c.beginPath();c.ellipse(x,y-1,r*.9,r*.55,0,0,Math.PI*2);
      c.fillStyle='rgba(231,221,188,.65)';c.fill();
    }
    detail=new T.CanvasTexture(cv);detail.wrapS=detail.wrapT=T.RepeatWrapping;detail.anisotropy=4;
  }
  const prev=mat.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
    prev(shader);
    shader.uniforms.uFiber={value:detail};
    shader.fragmentShader='uniform sampler2D uFiber;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 groundUV=vWP.xz*.205;
    vec3 grain=texture2D(uFiber,groundUV).rgb;
    float moss=smoothstep(.0,.09,diffuseColor.g-diffuseColor.r);
    float shade=vn(vWP*.88);
    diffuseColor.rgb *= mix(vec3(.77,.75,.79),vec3(1.19,1.15,1.03),shade);
    diffuseColor.rgb *= .28+1.44*grain;
    diffuseColor.rgb *= mix(vec3(1.),mix(vec3(.67,.89,.99),vec3(1.18,1.07,.74),shade),moss);
    `);
  };
  mat.customProgramCacheKey=()=> 'dawnMeadow36';
}

// Fit a short mantle and metal brooch to the animated collar of villagers.
const collars=new Map();
export function regalia(obj,e,L){
  const monster=e.kind==='mob' && ['orc','yeti'].includes(L.m);
  if(!monster && e.kind!=='npc' && e.kind!=='ally')return;
  let neck;
  obj.traverse(b=>{if(b.isBone && b.name==='Neck')neck=b});
  if(!neck)return;
  const color=monster?0x583047:({wizard:0x423780,ranger:0x23584d,cleric:0xd5c7a3,warrior:0x274a84,rogue:0x7d3449})[L.m]||0x804732;
  if(!collars.has(color)){
    const holder=new T.Group();
    part(holder,'Gorget',0,0,0,(o,t)=>{
      o(color,0,-.073,0,.278,.085,.174);
      for(const side of [-1,1]){
        o(color,side*.222,-.102,0,.113,.089,.142);
        o(monster?0x96909b:0xdba554,side*.222,-.144,0,.115,.033,.145);
        if(monster)t(ivory,[side*.24,-.091,0],[side*.383,.156,-.074],.061);
      }
      o(0xfac463,0,-.1,.179,.055,.065,.018);
      o(0x156767,0,-.1,.196,.032,.04,.012);
    });
    collars.set(color,holder);
  }
  const mantle=collars.get(color).clone();
  mantle.scale.setScalar((monster?1.65:1)/neck.getWorldScale(new T.Vector3()).x);
  mantle.quaternion.copy(neck.getWorldQuaternion(new T.Quaternion()).invert());
  neck.add(mantle);
}
