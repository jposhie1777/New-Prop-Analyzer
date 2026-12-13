import * as T from '../aldenmere3d/lib/three.module.min.js';
const $=id=>document.getElementById(id), PI=Math.PI, tau=2*PI, {sin,cos,abs,hypot,min,max}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),vec=(...p)=>new T.Vector3(...p);
let seed=5721;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const defaults={x:2.5,z:56,yaw:0,cash:0,best:0,quality:'Auto',audio:true,found:[]};
let save={...defaults},storage=true;
try{Object.assign(save,JSON.parse(localStorage.getItem('sunward.1')))}catch{storage=false}
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.09,500);
scene.fog=new T.FogExp2(0xffb69f,.0078);
const sun=new T.DirectionalLight(0xffd8a3,2.5);
sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:165});
sun.shadow.normalBias=.035;sun.shadow.bias=-.0004;
scene.add(sun,sun.target,new T.HemisphereLight(0xffe9ff,0xb094b1,1.87));
const clock={value:0};
const sky=new T.Mesh(new T.SphereGeometry(360,36,22),new T.ShaderMaterial({
side:T.BackSide,depthWrite:false,
vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 v;
void main(){
 vec3 d=normalize(v); float h=max(d.y,0.);
 vec3 c=mix(vec3(1.,.48,.28),vec3(.86,.26,.37),smoothstep(.02,.24,h));
 c=mix(c,vec3(.12,.19,.48),smoothstep(.14,.62,h));
 c=mix(c,vec3(.025,.09,.25),smoothstep(.58,.98,h));
 float r=distance(d,normalize(vec3(.29,.136,-1.)));
 c+=vec3(1.,.56,.18)*(.15/(r+.12)+.33*exp(-r*9.));
 c=mix(c,vec3(1.,.99,.74),1.-smoothstep(.062,.064,r));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`}));
scene.add(sky);
const sea=new T.Mesh(new T.PlaneGeometry(300,560),new T.ShaderMaterial({
uniforms:{time:clock},vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
fragmentShader:`varying vec3 p;uniform float time;
void main(){
 vec3 d=normalize(p-cameraPosition);
 float wave=sin(p.x*3.+p.z*.4+time*1.7)+sin(p.z*5.+p.x*1.3+time*2.)*.5+sin(p.z*12.-time)*.3;
 float glint=pow(max(0.,dot(normalize(vec2(.29,-1.)),normalize(d.xz))),24.);
 vec3 col=mix(vec3(.022,.29,.37),vec3(.81,.36,.37),pow(1.-abs(d.y),6.));
 col+=vec3(1.,.62,.27)*glint*smoothstep(.18,1.3,wave)+.034*wave;
 col=mix(vec3(.76,.94,.91),col,smoothstep(30.,31.2,p.x+.36*wave));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`}));
sea.rotation.x=-PI/2;sea.position.set(180,-.09,0);scene.add(sea);
// Batch the street geometry by material and shape.
const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,10),ball=new T.SphereGeometry(.5,12,8);
const matte=new T.MeshLambertMaterial(),lit=new T.MeshBasicMaterial(),batches=new Map();
const dummy=new T.Object3D();
function shape(g,c,x,y,z,w,h,d,ry=0,rz=0,rx=0,mat=matte){
 const key=g.id+'/'+mat.id;
 if(!batches.has(key))batches.set(key,{g,mat,items:[]});
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();
 batches.get(key).items.push([dummy.matrix.clone(),new T.Color(c)]);
}
const B=(...a)=>shape(cube,...a),C=(...a)=>shape(round,...a);
const glow=(...a)=>shape(cube,...a,0,0,0,lit);
function mesh(parent,g,mat,x,y,z,w=1,h=1,d=1){
 const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
}
function ground(c,x,z,w,d,y=0){
 const o=mesh(scene,cube,new T.MeshLambertMaterial({color:c}),x,y-.11,z,w,.22,d);o.receiveShadow=true;return o;
}
// A tile of asphalt grain, patched seams and aggregate, shared across the island.
const tile=document.createElement('canvas');tile.width=tile.height=512;
const paint=tile.getContext('2d'),pixels=paint.createImageData(512,512);
for(let i=0;i<512*512;i++){
 const g=176+rand()*74+10*sin(i/512*.16)*cos(i%512*.23);
 pixels.data.set([g,g,g,255],i*4);
}
paint.putImageData(pixels,0,0);
for(let i=0;i<19;i++){
 paint.beginPath();let x=rand()*512,y=rand()*512;
 paint.moveTo(x,y);
 for(let j=0;j<23;j++)paint.lineTo(x+=rand()*6-1,y+=rand()*9-4);
 paint.strokeStyle='#17172755';paint.stroke();
}
const asphalt=new T.CanvasTexture(tile);asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.repeat.set(18,26);
const road=ground(0x554f60,-58,0,141,208);
road.material=new T.MeshPhongMaterial({color:0x554e63,map:asphalt,specular:0x53424a,shininess:9});
ground(0xe6ba8a,20,0,20,208,-.04);
ground(0xeaab81,-51,0,163,212,-.22);
const xs=[-112,-56,0],zs=[-84,-28,28,84],walls=[];
function wall(x,z,w,d){walls.push([x-w/2,z-d/2,x+w/2,z+d/2])}
const ivory=0xffedd1,navy=0x263453,white=0xfff6dd;
for(const x of xs){
 for(let z=-90;z<92;z+=6)if(zs.every(a=>abs(a-z)>7)){
  B(0xffc25c,x,.016,z,.12,.02,3);
  for(const s of [-1,1])B(white,x+s*5.45,.016,z,.09,.02,5.96);
 }
 for(const z of zs)for(const side of [-1,1])for(let i=-4;i<=4;i++)
  B(white,x+i*1.15,.021,z+side*7,.59,.02,2.4);
}
for(const z of zs)for(let x=-106;x<0;x+=6)if(xs.every(a=>abs(a-x)>7)){
 B(0xffc25c,x,.016,z,3,.02,.12);
 for(const s of [-1,1])B(white,x,.016,z+s*5.45,6,.02,.09);
}
ground(0xd9b798,9,0,6,204,.13);
ground(0xd1baa7,-124,0,12,204,.13);
for(const s of [-1,1])ground(0xd1baa7,-56,s*96,124,12,.13);
for(let z=-100;z<102;z+=2)B(z%4?ivory:0xcb605a,6.11,.08,z,.22,.16,2);
const names=['PALOMA','AZUL','VELA','COVE','CLUB SOL','MIRAGE','TIDAL','LOLA','OASIS','SABAL','MIDTOWN','CALYPSO'];
function sign(x,y,z,name,color){
 const cv=document.createElement('canvas');cv.width=768;cv.height=144;
 const ctx=cv.getContext('2d');ctx.fillStyle='#27203c';ctx.fillRect(0,0,768,144);
 ctx.textAlign='center';ctx.font='italic 900 98px sans-serif';ctx.shadowColor=color;ctx.shadowBlur=22;ctx.fillStyle=color;
 ctx.fillText(name,384,106,709);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.strokeRect(6,6,756,132);
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
 const panel=mesh(scene,new T.PlaneGeometry(10,1.92),new T.MeshBasicMaterial({map}),x,y,z);panel.rotation.y=PI/2;
}
let number=0;
for(const x of [-84,-28])for(const z of [-56,0,56]){
 ground(0xcdb5a8,x,z,44,44,.14);
 for(const side of [-1,1]){
  const cz=z+side*9.4,w=31,d=17.6,n=number++,floors=[5,3,7,4,6,3,4,6,3,5,6,4][n],height=4+floors*3;
  const tint=[0xe8a38b,0x8ec7c6,0xe5ceba,0xefa5bc,0xcfba94,0xb0acc9][n%6];
  const accent=[0xff7683,0x60ffff,0xffdb7a][n%3];
  wall(x,cz,w+1,d+.4);
  B(tint,x,height/2,cz,w,height,d);
  B(navy,x,2,cz,w+.2,3.65,d+.2);
  for(let j=-3;j<=3;j++)B(ivory,x+15.94,2,cz+j*2.7,.62,4,.32);
  B(ivory,x,4,cz,w+3,.45,d+1.6);
  glow(accent,x+17.03,4,cz,.09,.14,d+1.61);
  for(let j=0;j<floors;j++){
   const y=5.6+j*3;
   for(const s of [-1,1]){
    B(ivory,x,y+1.36,cz,w+1.5,.21,d+1.05);
    for(let i=-2;i<=2;i++)B(rand()<.21?0xffc085:0x466181,x+s*15.56,y,cz+i*3.23,.15,1.91,2.75);
    for(let i=-4;i<=4;i++)B(rand()<.14?0xffc085:0x3b5574,x+i*3.24,y,cz+s*8.83,2.49,1.91,.13);
    if(n%2===0)B(0x6f98a3,x+s*15.99,y-.84,cz,.16,.65,d);
   }
  }
  for(const s of [-1,1])B(ivory,x+15.87,height/2,cz+s*8.53,.72,height+1,.5);
  B(tint,x-4,height+1.4,cz,10,2.8,7);
  sign(x+16.14,5.9,cz,names[n],['#ff8eaf','#7fffee','#ffd780'][n%3]);
  for(let j=-2;j<=2;j++){
   const px=x+j*6;
   B(n%2?0xeb726b:0x4aa597,px,3.4,cz+side*9.55,5.64,.18,1.8,0,0,side*.22);
   for(let i=-2;i<=2;i++)B(ivory,px+i*1.12,3.5,cz+side*9.55,.31,.08,1.82,0,0,side*.22);
  }
 }
}
// Behind the playable streets, build a hazy skyline.
for(let i=0;i<96;i++){
 const x=i%3===0?-148-rand()*50:8-rand()*160,z=i%3===0?rand()*230-115:(i%2?1:-1)*(124+rand()*55),h=13+rand()*61;
 B(0x717193,x,h/2,z,13,h,13);
 for(let j=4;j<h;j+=4)B(0x4c587b,x,j,z,13.2,2,13.2);
 B(0x565373,x,h+1,z,7,3,7);
}
// Curved pinnate fronds with gaps at their tips.
const frond=new T.BufferGeometry(),points=[];
for(let i=0;i<14;i++){
 const a=i/14,b=(i+1)/14,y=t=>4*t-5*t*t;
 for(const s of [-1,1]){
  const w=.42*sin(PI*(a+.055))**.55*s;
  points.push(a,y(a),0,b,y(b),0,a+.095,y(a)-.28,w,b,y(b),0,b+.072,y(b)-.32,w*.87,a+.095,y(a)-.28,w);
 }
}
frond.setAttribute('position',new T.Float32BufferAttribute(points,3));frond.computeVertexNormals();
const leaves=new T.MeshLambertMaterial({side:T.DoubleSide});
function palm(x,z){
 const h=5+rand()*3.6;
 C(0x856046,x,h/2,z,.33,h,.33);
 for(let j=1;j<h;j+=.46)C(0x543d39,x,j,z,.356,.07,.356);
 for(let j=0;j<12;j++)shape(frond,[0x236953,0x355739,0x648740][j%3],x,h,z,2.72+rand(),1,1,j*2.4,rand()*.36-.19,0,leaves);
 C(0x40643b,x,h-.28,z,.53,.92,.53);
 wall(x,z,.42,.42);
}
for(let z=-94;z<100;z+=12)palm(10.5,z);
for(const x of [-8,-64,-104,-48])for(const z of [-72,-40,-15,15,40,72])palm(x,z);
for(let z=-96;z<98;z+=24){
 const x=7;
 C(navy,x,2.7,z,.126,5.4,.126);B(navy,x-.84,5.43,z,1.8,.13,.16);
 glow(0xffecac,x-1.56,5.33,z,.82,.12,.3);
 wall(x,z,.22,.22);
}
const parasol=new T.ConeGeometry(1.7,.69,1,1,true,0,tau/10);
for(let i=0;i<27;i++){
 const z=i*7-92,x=19+rand()*5;
 C(white,x,1.22,z,.08,2.44,.08);
 for(let j=0;j<10;j++)shape(parasol,j%2?ivory:i%2?0xf06061:0x29bebe,x,2.37,z,1,1,1,j*tau/10,0,0,leaves);
 for(const s of [-1,1])B(white,x+1,.23,z+s*.7,1.9,.13,.65,0,-.16);
 wall(x,z,.18,.18);
}
for(let i=0;i<7;i++){
 const x=48+rand()*39,z=rand()*176-88;
 B(white,x,.33,z,2,.96,6);C(white,x,4,z,.09,8,.09);
 B(0xffefd2,x,4,z,.12,5.9,2.9,0,0,-.18);
}
for(const s of [-1,1]){
 B(0xca9275,-52,.41,s*101,156,.82,.42);
 wall(-52,s*101,156,.42);
}
B(0xb28878,-127,.5,0,.5,1,202);
for(const {g,mat,items} of batches.values()){
 const m=new T.InstancedMesh(g,mat,items.length);m.castShadow=mat!==lit;m.receiveShadow=true;
 items.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)});scene.add(m);
}
batches.clear();
const materials=new Map();
function part(parent,g,c,...args){
 if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c}));
 const o=mesh(parent,g,materials.get(c),...args);o.castShadow=true;return o;
}
// Bevel the coupe's panels with a rounded box profile.
const panel=new T.BoxGeometry(1,1,1,8,8,8);
const attr=panel.attributes.position;
for(let i=0;i<attr.count;i++){
 const p=vec().fromBufferAttribute(attr,i),q=p.clone().clampScalar(-.365,.365);
 const n=p.sub(q).normalize();panel.attributes.normal.setXYZ(i,n.x,n.y,n.z);
 q.addScaledVector(n,.135);attr.setXYZ(i,q.x,q.y,q.z);
}
const enamel=new T.MeshPhongMaterial({color:0xe82f3f,specular:0xffb0aa,shininess:22});
const glass=new T.MeshPhongMaterial({color:0x283550,specular:0xa9beff,shininess:13});
const tail=new T.MeshBasicMaterial({color:0xff3460});
// One draw for each traffic car instead of drawing its fittings separately.
function combine(group){
 const positions=[],normals=[],colors=[];
 for(const child of group.children){
  child.updateMatrix();
  const g=child.geometry.clone().applyMatrix4(child.matrix);
  const a=g.index?g.toNonIndexed():g;
  positions.push(...a.attributes.position.array);normals.push(...a.attributes.normal.array);
  for(let i=0;i<a.attributes.position.count;i++)colors.push(...child.material.color.toArray());
 }
 const g=new T.BufferGeometry();
 for(const [name,values] of Object.entries({position:positions,normal:normals,color:colors}))g.setAttribute(name,new T.Float32BufferAttribute(values,3));
 group.clear();mesh(group,g,trafficPaint,0,0,0).castShadow=true;
}
const trafficPaint=new T.MeshLambertMaterial({vertexColors:true});
function car(color,hero=false){
 const group=new T.Group();scene.add(group);
 const black=0x171925;
 const box=(c,...p)=>{
  const o=part(group,hero&&c===color?panel:cube,c,...p);
  if(hero&&c===color)o.material=enamel;
  if(hero&&[0x17243a,0x40546a,0x223048].includes(c))o.material=glass;
  return o;
 };
 box(black,0,.34,0,1.96,.25,4.32);
 box(color,0,.61,0,2.02,.51,4.38);
 box(color,0,.85,-1.38,1.98,.16,1.57).rotation.x=-.072;
 box(color,0,.9,1.62,2,.19,1.12);
 box(0x223048,0,1.09,.16,1.76,.51,1.83);
 box(0x40546a,0,1.09,-.85,1.76,.085,.91).rotation.x=-.66;
 box(0x17243a,0,1.125,1.06,1.77,.083,.79).rotation.x=.72;
 box(color,0,1.405,.105,1.74,.109,1.54);
 for(const s of [-1,1]){
  box(color,s*.875,1.11,.15,.08,.57,.105);
  box(color,s*.873,1.1,1.08,.106,.1,.9).rotation.x=.72;
  box(color,s*.873,1.095,-.856,.095,.09,.94).rotation.x=-.66;
  box(color,s*1.02,1,-.66,.3,.12,.22);
  box(black,s*.68,.71,2.198,.67,.23,.035);
  box(0xff3549,s*.68,.765,2.224,.59,.048,.045).material=tail;
  if(hero){
   box(black,s*.18,1.461,.105,.24,.006,1.36);
   box(0xff3549,s*.68,.675,2.224,.59,.036,.045).material=tail;
   for(let i=0;i<3;i++)box(black,s*(.49+i*.15),.72,2.25,.022,.165,.019);
   part(group,round,black,s*.74,.27,2.319,.134,.012,.134).rotation.x=PI/2;
  }
  box(white,s*.68,.69,-2.202,.56,.154,.045);
  for(const a of [-1,1]){
   part(group,round,black,s*.975,.36,a*1.43,.73,.25,.73).rotation.z=PI/2;
   part(group,round,0xbcc1cd,s*1.107,.36,a*1.43,.44,.035,.44).rotation.z=PI/2;
   if(hero)part(group,round,navy,s*1.13,.36,a*1.43,.27,.04,.27).rotation.z=PI/2;
  }
 }
 box(white,0,.62,2.225,.43,.19,.042);
 if(hero){
  box(black,0,.42,2.21,1.92,.13,.085);
  for(const s of [-1,1]){
   box(black,s*.68,1.04,1.91,.065,.23,.11);
   box(black,s*.18,.997,1.67,.24,.015,.93);
   part(group,round,0x9399ab,s*.74,.27,2.18,.179,.26,.179).rotation.x=PI/2;
  }
  box(black,0,1.177,1.92,2.06,.061,.27);
  const plate=document.createElement('canvas');plate.width=256;plate.height=112;
  const c=plate.getContext('2d');c.fillStyle='#ffe7b2';c.fillRect(0,0,256,112);
  c.fillStyle='#28334f';c.font='900 66px sans-serif';c.textAlign='center';c.fillText('SOL 01',128,87);
  c.fillStyle='#b84746';c.fillRect(0,0,256,20);
  const map=new T.CanvasTexture(plate);map.colorSpace=T.SRGBColorSpace;
  mesh(group,new T.PlaneGeometry(.443,.2),new T.MeshBasicMaterial({map}),0,.62,2.252);
  for(let i=0;i<5;i++)box(black,.114*(i-2),.317,2.19,.033,.165,.204);
 }else combine(group);
 return group;
}
const auto=car(0xf74140,true);
auto.position.set(save.x,0,save.z);auto.rotation.y=-save.yaw;
function person(shirt,skin){
 const g=new T.Group();scene.add(g);
 const body=part(g,ball,shirt,0,1.13,0,.63,.81,.385);
 part(g,ball,skin,0,1.67,0,.35,.423,.369);
 part(g,ball,0x251a22,0,1.785,.032,.38,.26,.38);
 part(g,round,skin,0,1.477,0,.19,.215,.19);
 const limbs=[];
 for(const s of [-1,1]){
  const leg=new T.Group(),arm=new T.Group();g.add(leg,arm);leg.position.set(s*.128,.86,0);arm.position.set(s*.277,1.345,0);
  part(leg,round,navy,0,-.36,0,.21,.785,.21);part(leg,cube,ivory,0,-.771,-.045,.204,.144,.337);
  part(arm,round,skin,0,-.34,0,.142,.62,.142);part(arm,round,shirt,0,-.107,0,.202,.297,.202);
  limbs.push({leg,arm,s});
 }
 g.userData.stride=t=>{for(const {leg,arm,s} of limbs){leg.rotation.x=s*t;arm.rotation.x=-s*t*.84}body.position.y=1.13+.035*abs(t)};
 return g;
}
const player=person(0x28abb0,0xab6140);player.visible=false;
const traffic=[],walkers=[];
for(let i=0;i<7;i++){
 const obj=car([0x3599ae,ivory,0x675498,0xeda734][i%4]);
 const s=i%2?1:-1;obj.position.set(xs[i%3]-s*2.7,0,-89+25*i);obj.rotation.y=s===1?PI:0;
 traffic.push({obj,s,speed:5+rand()*3});
}
for(let i=0;i<13;i++){
 const obj=person([0xf1aa3c,0x984977,ivory,0xb8d952][i%4],i%2?0xd59465:0x914b36);
 obj.position.set([8.6,-7.4,-63.4,14.6][i%4],.13,-88+14*i);walkers.push({obj,s:i%2?1:-1});
}
const route=[[2,-28],[1,-83],[-56,-84],[-111,-83],[-112,-28],[-112,28],[-111,83],[-56,84],[0,83],[2,56]];
const gate=new T.Group();scene.add(gate);gate.visible=false;
const beacon=new T.MeshBasicMaterial({color:0x76ffe1,transparent:true,opacity:.77});
for(const s of [-1,1])mesh(gate,cube,beacon,s*4.7,2.5,0,.18,5,.18);
mesh(gate,cube,beacon,0,.085,0,9.4,.13,.6);
mesh(gate,cube,beacon,0,5,0,9.5,.16,.2);
const tokens=[[-28,-23],[-83,34],[16,10],[-120,-7],[-26,92],[15,-70]].map(([x,z],i)=>{
 const o=mesh(scene,new T.TorusGeometry(.55,.114,8,20),new T.MeshBasicMaterial({color:0xffda6a}),x,1,z);
 o.visible=!save.found.includes(i);return o;
});
let driving=true,yaw=save.yaw,speed=0,steer=0,gas=0,brake=0,push=0,stickId=null,panId=null,pan=0,tilt=0,panTime=0,lastX,lastY;
let paused=false,racing=false,stage=0,elapsed=0,toastTime=0,started=false,audio,engine,gain;
function persist(){
 Object.assign(save,{x:auto.position.x,z:auto.position.z,yaw:-auto.rotation.y});
 try{localStorage.setItem('sunward.1',JSON.stringify(save))}catch{storage=false}
}
function toast(msg,seconds=3){$('toast').textContent=msg;toastTime=seconds;$('toast').hidden=false}
function startAudio(){
 if(!save.audio)return;
 try{
 if(!audio){
  audio=new (window.AudioContext||window.webkitAudioContext)();
  engine=audio.createOscillator();engine.type='triangle';gain=audio.createGain();gain.gain.value=0;
  engine.connect(gain).connect(audio.destination);engine.start();
 }
 if(audio.state==='suspended')audio.resume();
 }catch{}
}
function chime(){
 if(!audio||!save.audio)return;
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
 o.frequency.setValueAtTime(560,t);o.frequency.setValueAtTime(840,t+.095);
 g.gain.setValueAtTime(.09,t);g.gain.exponentialRampToValueAtTime(.001,t+.32);
 o.connect(g).connect(audio.destination);o.start();o.stop(t+.35);
}
function release(){
 steer=push=brake=gas=0;panId=stickId=null;
 $('knob').style.transform='';document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'));
}
function touch(id,down,move,up){
 const el=$(id);let held=null;
 el.onpointerdown=e=>{if(held!==null||paused)return;held=e.pointerId;el.setPointerCapture(held);down(e)};
 el.onpointermove=e=>{if(held===e.pointerId)move(e)};
 el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{if(held===e.pointerId){held=null;up()}};
}
document.addEventListener('pointerdown',()=>{started=true;startAudio()},{capture:true});
function stick(e){
 const r=$('stick').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 const k=max(33,hypot(x,y));steer=x/k;push=-y/k;
 $('knob').style.transform='translate('+steer*32+'px,'+(-push*32)+'px)';
}
touch('stick',stick,stick,()=>{steer=push=0;$('knob').style.transform=''});
for(const id of ['throttle','brake']){
 const set=v=>{if(id==='brake')brake=v;else gas=v;$(id).classList.toggle('held',!!v)};
 touch(id,()=>set(1),()=>{},()=>set(0));
}
touch('view',e=>{panId=e.pointerId;lastX=e.clientX;lastY=e.clientY},e=>{
 pan-=(e.clientX-lastX)*.009;tilt=clamp(tilt+(e.clientY-lastY)*.012,-.19,.65);
 lastX=e.clientX;lastY=e.clientY;panTime=1.8;
},()=>panId=null);
function raceUI(){
 gate.visible=racing;$('race').textContent=racing?'End run':'Sprint';$('goal').hidden=!racing;
 if(racing){
  const [x,z]=route[stage],[a,b]=route[(stage+route.length-1)%route.length];
  gate.position.set(x,0,z);gate.rotation.y=abs(a-x)>abs(b-z)?PI/2:0;
 }
}
$('race').onclick=()=>{
 racing=!racing;stage=elapsed=0;raceUI();
 if(racing)toast('Drive through the mint gates',2);
};
function mode(){
 player.visible=!driving;$('pedals').hidden=$('race').hidden= !driving;
 $('enter').textContent=driving?'Exit car':'Enter car';speed=0;pan=tilt=0;release();
}
function collision(x,z,r){
 if(x<-126+r||x>29-r||abs(z)>100-r)return true;
 return walls.some(([a,b,c,d])=>x>a-r&&x<c+r&&z>b-r&&z<d+r);
}
$('enter').onclick=()=>{
 if(driving){
  if(abs(speed)>1.5)return toast('Stop first');
  const p=auto.position;
  let placed=false;
  for(const s of [-1,1]){
   const x=p.x+s*1.94*cos(yaw),z=p.z+s*1.94*sin(yaw);
   if(!collision(x,z,.32)){player.position.set(x,0,z);placed=true;break}
  }
  if(!placed)return toast('Move away from the wall');
  racing=false;raceUI();driving=false;
 }else{
  if(player.position.distanceTo(auto.position)>3.6)return toast('Walk up to your red coupe');
  driving=true;yaw=-auto.rotation.y;
 }
 mode();toast(driving?"Back behind the wheel":"Push the stick to walk or run",2);persist();
};
let ratio=1;
function resize(){
 camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.8?76:62;camera.updateProjectionMatrix();
 ratio=min(devicePixelRatio,save.quality==='High'?2:save.quality==='Eco'?1:1.55);
 renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
 renderer.shadowMap.enabled=save.quality!=='Eco';
}
window.addEventListener('resize',resize);resize();
function menu(){
 $('quality').textContent='Graphics · '+save.quality;
 $('sound').textContent=save.audio?'Sound on':'Sound off';
 $('stats').textContent=(save.best?'Best '+save.best.toFixed(1)+'s':'Sprint pays $500')+' · '+save.found.length+'/6 gold rings · '+(storage?'Autosave on':'Storage unavailable');
 $('full').hidden=!document.documentElement.requestFullscreen;
}
function pause(on){
 paused=on;release();persist();menu();$('shade').hidden=!on;
 if(gain)gain.gain.value=0;
}
$('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);
$('reset').onclick=()=>{auto.position.set(2.5,0,56);auto.rotation.y=yaw=0;driving=true;racing=false;mode();raceUI();pause(false)};
$('quality').onclick=()=>{save.quality=({Auto:'High',High:'Eco',Eco:'Auto'})[save.quality];resize();menu();persist()};
$('sound').onclick=()=>{save.audio=!save.audio;startAudio();menu();persist()};
$('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>toast('Fullscreen unavailable'))};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
window.addEventListener('pagehide',persist);
window.addEventListener('blur',release);
function update(dt){
 clock.value+=dt;const time=clock.value;
 if((toastTime-=dt)<0)$('toast').hidden=true;
 const p=(driving?auto:player).position;
 if(!driving&&panId===null){yaw+=pan;pan=0}
 if(panId===null&&(panTime-=dt)<0){
  pan=Math.atan2(sin(pan),cos(pan))*Math.exp(-dt*4);tilt*=Math.exp(-dt*4);
 }
 let dx,dz;
 tail.color.setHex(brake?0xffb486:0xff2855);
 if(driving){
  speed+=dt*(gas*(speed<0?17:9)-brake*(speed>.15?18:5));
  speed=clamp(speed*Math.exp(-dt*(gas||brake?.15:1.12)),-7,27);
  if(abs(speed)<.04&&!gas&&!brake)speed=0;
  yaw+=steer*clamp(speed/4,-1,1)*dt*2.04/(1+abs(speed)*.035);
  auto.rotation.y=-yaw;dx=sin(yaw)*speed*dt;dz=-cos(yaw)*speed*dt;
 }else{
  const mag=hypot(steer,push);
  speed=mag<.15?0:mag*5.4;
  const angle=yaw+pan+Math.atan2(steer,push);
  dx=sin(angle)*speed*dt;dz=-cos(angle)*speed*dt;
  if(speed)player.rotation.y=-angle;
  player.userData.stride(sin(time*11)*speed*.117);
 }
 const r=driving?1.68:.3;
 function blocked(x,z){
  if(collision(x,z,r))return true;
  if(!driving&&hypot(x-auto.position.x,z-auto.position.z)<1.46)return true;
  return traffic.some(({obj})=>abs(x-obj.position.x)<r+.71&&abs(z-obj.position.z)<r+1.83);
 }
 if(!blocked(p.x+dx,p.z+dz)){p.x+=dx;p.z+=dz}
 else if(driving)speed*=-.15;
 else if(!blocked(p.x+dx,p.z))p.x+=dx;else if(!blocked(p.x,p.z+dz))p.z+=dz;
 p.y=xs.some(x=>abs(x-p.x)<6)&&abs(p.z)<90||zs.some(z=>abs(z-p.z)<6)&&p.x>=-118&&p.x<6?0:p.x>12?-.04:.14;
 for(const t of traffic){
  t.obj.visible=t.obj.position.distanceTo(p)<98;
  const q=t.obj.position;
  if([p,auto.position].some(v=>abs(v.x-q.x)<2.55&&(v.z-q.z)*t.s>-1&&(v.z-q.z)*t.s<6.3))continue;
  q.z+=t.speed*t.s*dt;
  if(abs(q.z)>97){t.s*=-1;q.x+=-5.4*t.s;t.obj.rotation.y=t.s===1?PI:0}
 }
 for(const w of walkers){
  w.obj.visible=w.obj.position.distanceTo(p)<54;
  const q=w.obj.position;
  if(abs(q.z)>91)w.s=-Math.sign(q.z);
  q.z+=w.s*1.32*dt;w.obj.rotation.y=w.s===1?PI:0;
  w.obj.userData.stride(sin(time*6+q.x)*.37);
 }
 tokens.forEach((t,i)=>{
  if(!t.visible)return;
  t.rotation.y=time*1.7;t.position.y=1.08+.18*sin(time*3+i);
  if(p.distanceTo(t.position)<2.25){t.visible=false;save.found.push(i);save.cash+=100;chime();toast('+$100   •   '+save.found.length+'/6 rings');persist()}
 });
 if(racing){
  elapsed+=dt;let dist=p.distanceTo(gate.position);
  if(dist<6.5){
   stage++;chime();
   if(stage===route.length){
    save.best=save.best?min(elapsed,save.best):elapsed;save.cash+=500;
    toast('+$500   •   '+elapsed.toFixed(1)+'s   •   Best '+save.best.toFixed(1)+'s',5);
    racing=false;persist();
   }
   raceUI();
  }
  if(racing)$('goal').textContent=(stage+1)+'/10   ·   '+Math.round(p.distanceTo(gate.position))+' m   ·   '+elapsed.toFixed(1)+' s';
 }
 if(audio&&gain){
  engine.frequency.value=40+abs(speed)*3.55;
  gain.gain.setTargetAtTime(driving&&save.audio?(.045+.034*gas):0,audio.currentTime,.06);
 }
 cameraFollow(p);map(p);
 $('cash').textContent='$'+save.cash.toLocaleString();
 $('area').textContent=p.x>12?'Shell Beach':p.x>-34?'Coral Mile':p.x>-84?'Palm Square':'West Pier';
 $('speed').textContent=driving?(speed<0?'R  ':'')+Math.round(abs(speed)*2.237)+' mph':'';
}
function cameraFollow(p){
 const angle=yaw+pan,s=sin(angle),c=cos(angle);
 const height=driving?1.13:1.28,dist=driving?(camera.aspect<.8?7.9:7.25):4.2;
 let arm=dist;
 for(let j=.45;j<dist;j+=.24){
  const x=p.x-j*s,z=p.z+j*c;
  if(walls.slice(0,12).some(([a,b,e,f])=>x>a-.5&&x<e+.5&&z>b-.5&&z<f+.5)){arm=max(.48,j-.32);break}
 }
 camera.position.set(p.x-s*arm,p.y+height+arm*(.335+tilt),p.z+c*arm);
 camera.lookAt(p.x+s*3,p.y+height+.65,p.z-c*3);
 sky.position.copy(camera.position);
 sun.target.position.copy(p);sun.position.set(p.x+49,54,p.z-38);
}
const ctx=$('map').getContext('2d');
function map(p){
 const c=ctx;
 c.setTransform(1,0,0,1,0,0);c.fillStyle='#182038';c.fillRect(0,0,280,280);
 c.translate(140,140);c.rotate(-yaw);c.scale(1.78,1.78);c.translate(-p.x,-p.z);
 c.fillStyle='#296b80';c.fillRect(30,-280,250,560);
 c.fillStyle='#b4886c';c.fillRect(12,-100,18,200);
 c.fillStyle='#62667e';for(const x of xs)c.fillRect(x-6,-90,12,180);for(const z of zs)c.fillRect(-118,z-6,124,12);
 const dot=(x,z,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,z,r,0,tau);c.fill()};
 for(const o of tokens)if(o.visible)dot(o.position.x,o.position.z,2.6,'#ffdc75');
 if(!driving)dot(auto.position.x,auto.position.z,3.7,'#ff5642');
 const target=racing?gate.position:!driving?auto.position:null;
 if(target){
  const x=target.x-p.x,z=target.z-p.z,k=min(1,69/max(.01,hypot(x,z)));
  dot(p.x+x*k,p.z+z*k,5,racing?'#7fffd9':'#ff594d');
 }
 c.setTransform(1,0,0,1,140,140);c.beginPath();c.moveTo(0,-16);c.lineTo(12,13);c.lineTo(0,8);c.lineTo(-12,13);c.closePath();c.fillStyle='white';c.strokeStyle='#171328';c.lineWidth=5;c.stroke();c.fill();
}
let prior=performance.now(),lastSave=0,frames=0,sampled=0;
function frame(now){
 const dt=min(.05,max(0,(now-prior)/1000));prior=now;
 if(!paused){
  update(dt);renderer.render(scene,camera);
  if(now-lastSave>4500){lastSave=now;persist()}
  if(save.quality==='Auto'&&started&&++frames>=90){
   if(sampled&&now-sampled>3550&&ratio>.86){ratio=max(.85,ratio-.24);renderer.setPixelRatio(ratio)}
   frames=0;sampled=now;
  }
 }
 requestAnimationFrame(frame);
}
toast(storage?'Left thumb to steer  ·  Hold GAS':'Saves unavailable in this browser',5);
frame(prior);$('load').hidden=true;
