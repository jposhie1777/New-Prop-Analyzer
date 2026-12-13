import * as T from '../aldenmere3d/lib/three.module.min.js';
const $=id=>document.getElementById(id), PI=Math.PI, tau=2*PI, {sin,cos,abs,hypot,min,max}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),vec=(...p)=>new T.Vector3(...p);
let seed=5721;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const defaults={x:2.5,z:56,yaw:0,cash:0,best:0,quality:'Auto',audio:true,found:[]};
let save={...defaults},storage=true;
try{Object.assign(save,JSON.parse(localStorage.getItem('sunward.1')))}catch{storage=false}
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.09,500);
scene.fog=new T.FogExp2(0xf8c5a8,.0057);
const sun=new T.DirectionalLight(0xffd49e,3.55);
sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:165});
sun.shadow.normalBias=.035;sun.shadow.bias=-.0004;
scene.add(sun,sun.target,new T.HemisphereLight(0xc1d7ff,0x958483,1.59));
// CC0 textures from Poly Haven (https://polyhaven.com/a/<id>), resized for mobile.
// sky.webp uses kloppenheim_06_puresky. Ground maps use their original asset IDs.
const clock={value:0};
const loading=new T.LoadingManager();
const loader=new T.TextureLoader(loading);
function texture(name){
 const t=loader.load('./'+name+'.webp');
 t.colorSpace=T.SRGBColorSpace;
 t.wrapS=T.RepeatWrapping;
 return t;
}
const panorama=texture('sky');
const skyCode=`
 uniform sampler2D horizon;
 const vec3 lightDir=vec3(.407,.155,-.9);
 vec3 skyColor(vec3 d){
   vec2 uv=vec2(.61+atan(d.x,-d.z)*.159155-.068, .51+asin(clamp(d.y,-1.,1.))*.31831);
   vec3 sky=texture2D(horizon,uv).rgb;
   float r=length(d-normalize(lightDir));
   sky=mix(sky*vec3(1.17,.9,.76),sky*vec3(.71,.88,1.05),smoothstep(.12,.56,d.y));
   sky+=vec3(1.,.53,.19)*(.016/(.045+r)+.32*exp(-6.*r));
   sky=mix(vec3(1.,.69,.43),sky,smoothstep(-.07,.065,d.y));
   return sky+vec3(1.,.9,.63)*(1.-smoothstep(.026,.029,r));
 }
`;
const sky=new T.Mesh(new T.SphereGeometry(360,36,22),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{horizon:{value:panorama}},
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:skyCode+`
 varying vec3 v;
 void main(){
  gl_FragColor=vec4(skyColor(normalize(v)),1.);
  #include <colorspace_fragment>
 }`}));
scene.add(sky);
const sea=new T.Mesh(new T.PlaneGeometry(300,560),new T.ShaderMaterial({
 uniforms:{time:clock,horizon:{value:panorama}},
 vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
 fragmentShader:skyCode+`
 varying vec3 p;uniform float time;
 float waves(vec2 a){
   return sin(a.x*2.4+sin(a.y*1.3+time)+1.6*time)+
   .41*sin(a.x*5.-a.y*4.+time*2.3)+.19*sin(a.y*9.+a.x*11.-time*3.)+
   .12*sin(a.y*21.+a.x*13.+time*2.1);
 }
 void main(){
   vec3 d=normalize(p-cameraPosition);
   float h=waves(p.xz);
   float distanceToEye=length(p-cameraPosition);
   float detail=1.-smoothstep(14.,65.,distanceToEye);
   vec3 n=normalize(vec3((waves(p.xz+vec2(.04,0.))-h)*.28,1.,(waves(p.xz+vec2(0.,.04))-h)*.32));
   n=normalize(mix(vec3(.013*sin(p.x+time),1.,.009*sin(p.x*.86+p.z*.2+time)),n,.07+.93*detail));
   vec3 r=reflect(d,n);
   vec3 col=mix(vec3(.026,.43,.39),vec3(.006,.095,.16),smoothstep(30.,68.,p.x));
   vec3 reflected=skyColor(r);
   col=mix(col,reflected,.08+.49*pow(1.-clamp(dot(n,-d),0.,1.),4.));
   col=mix(col,vec3(.51,.52,.55),smoothstep(90.,270.,distanceToEye));
   col+=vec3(1.,.78,.51)*pow(max(dot(r,normalize(lightDir)),0.),480.);
   float shore=p.x+.36*h+sin(time+p.z*.27)*.44;
   col=mix(vec3(.92,.91,.8),col,smoothstep(30.,31.1,shore));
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
const sand=texture('coast_sand_01'),asphalt=texture('asphalt_02'),pavers=texture('concrete_pavement_02');
function ground(c,x,z,w,d,y=0){
 const base=c===0x524e60?asphalt:c===0xe6ba8a?sand:pavers;
 const scale=base===asphalt?7:base===sand?4:3;
 const map=base;map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 const surface=cube.clone(),uv=surface.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/scale,uv.getY(i)*d/scale);

 const mat=base===asphalt?new T.MeshPhongMaterial({map,color:0x999bab,specular:0x77635b,shininess:16,bumpMap:map,bumpScale:.019})
 :new T.MeshLambertMaterial({map,color:base===sand?0xfff5e2:0xe1d8da});
 if(base===sand)mat.color.multiplyScalar(1.67);
 const o=mesh(scene,surface,mat,x,y-.11,z,w,.22,d);o.receiveShadow=true;return o;
}
ground(0x524e60,-58,0,141,208);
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
// Recessed sashes, tinted glass, blinds and light behind selected windows.
function windowMaterial(tower=false){
 const c=document.createElement('canvas');c.width=512;c.height=tower?768:256;
 const p=c.getContext('2d');
 const cols=tower?8:3,rows=tower?16:1;
 p.fillStyle='#615961';p.fillRect(0,0,c.width,c.height);
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const w=c.width/cols,h=c.height/rows,x=w*i,y=h*j;
  const grad=p.createLinearGradient(x,y,x+w*.2,y+h);
  const warm=rand()<(tower?.098:.12);
  grad.addColorStop(0,warm?'#ffdc9c':'#7897ae');
  grad.addColorStop(.45,warm?'#e89956':'#36445c');
  grad.addColorStop(1,warm?'#a45132':'#182031');
  p.fillStyle=grad;p.fillRect(x+2,y+3,w-4,h-6);
  p.fillStyle='rgba(13,22,33,.57)';p.fillRect(x+2,y+2,w-4,h*.1);
  p.fillStyle='rgba(203,186,172,.30)';p.fillRect(x+4,y+4,rand()*w*.52,h-9);
  p.fillStyle='rgba(213,201,194,.55)';p.fillRect(x+1,y,2,h);
  if(!tower){
   p.fillStyle='#171f31';p.fillRect(x,y+h*.72,w,6);
   const n=rand()*13;
   for(let k=0;k<n;k++){p.fillStyle='#d2b49b88';p.fillRect(x+3,y+6+k*8,w-6,5)}
  }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 return new T.MeshPhongMaterial({map,specular:0x817872,shininess:16});
}
const panes=windowMaterial(),facade=windowMaterial(true);
const windowBox=(x,y,z,w,h,d)=>shape(cube,0xffffff,x,y,z,w,h,d,0,0,0,panes);
let number=0;
for(const x of [-84,-28])for(const z of [-56,0,56]){
 ground(0xcdb5a8,x,z,44,44,.14);
 for(const side of [-1,1]){
  const cz=z+side*9.4,w=31,d=17.6,n=number++,floors=[5,3,7,4,6,3,4,6,3,5,6,4][n],height=4+floors*3;
  const tint=[0xe8a38b,0x8ec7c6,0xe5ceba,0xefa5bc,0xcfba94,0xb0acc9][n%6];
  const accent=[0xff7683,0x60ffff,0xffdb7a][n%3];
  wall(x,cz,w+1,d+.4);
  B(tint,x,height/2,cz,w,height,d);
  windowBox(x,2,cz,w+.2,3.65,d+.2);
  for(let i=-7;i<=7;i++)for(const s of [-1,1])B(navy,x+i*2,2,cz+s*8.95,.085,3.7,.12);
  for(let j=-3;j<=3;j++)B(ivory,x+15.94,2,cz+j*2.7,.62,4,.32);
  B(ivory,x,4,cz,w+3,.45,d+1.6);
  glow(accent,x+17.03,4,cz,.09,.14,d+1.61);
  for(let j=0;j<floors;j++){
   const y=5.6+j*3;
   B(ivory,x,y+1.36,cz,w+1.5,.21,d+1.05);
   for(const s of [-1,1]){
    for(let i=-2;i<=2;i++)windowBox(x+s*15.56,y,cz+i*3.23,.15,1.91,2.75);
    for(let i=-4;i<=4;i++)windowBox(x+i*3.24,y,cz+s*8.83,2.49,1.91,.13);
    if(n%2===0){
     B(0x70848b,x+s*15.99,y-.84,cz,.12,.65,d);
     B(0x3a434a,x+s*16,y-.49,cz,.14,.056,d);
     for(let l=-4;l<=4;l++)B(0x333540,x+s*16.08,y-.81,cz+l*2.13,.068,.76,.063);
    }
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
 shape(cube,0xc4c8d4,x,h/2,z,13,h,13,0,0,0,facade);
 for(let j=4;j<h;j+=12)B(0xb2a697,x,j,z,13.3,.45,13.3);
 B(0x565373,x,h+1,z,7,3,7);
}
// Curved pinnate fronds with gaps at their tips.
const frond=new T.BufferGeometry(),points=[];
for(let i=0;i<23;i++){
 const a=i/23,b=(i+1)/23,y=t=>4.8*t-5.8*t*t;
 for(const s of [-1,1]){
  const w=.42*sin(PI*(a+.024))**.55*s;
  points.push(a,y(a),0,b,y(b),0,a+.066,y(a)-.28,w,b,y(b),0,b+.054,y(b)-.32,w*.87,a+.066,y(a)-.28,w);
 }
}
frond.setAttribute('position',new T.Float32BufferAttribute(points,3));frond.computeVertexNormals();
const leaves=new T.MeshLambertMaterial({side:T.DoubleSide});
function palm(x,z){
 const h=6.12+rand()*3.8;
 C(0x856046,x,h/2,z,.33,h,.33);
 for(let j=1;j<h;j+=.46)C(0x543d39,x,j,z,.356,.07,.356);
 for(let j=0;j<12;j++)shape(frond,[0x236953,0x355739,0x648740][j%3],x,h,z,2.72+rand(),1,1,j*2.4,rand()*.64-.29,0,leaves);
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
const sail=new T.BufferGeometry();
sail.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0,0,.09,1],3));
sail.computeVertexNormals();
for(let i=0;i<6;i++){
 const x=50+rand()*54,z=i*34-85+rand()*12,h=6+rand()*5;
 shape(ball,white,x,.13,z,2.4,1.15,8.6);
 B(0xe7dace,x,.73,z,1.32,.49,2.56);
 C(navy,x,h/2,z,.076,h,.076);
 shape(sail,ivory,x,1.37,z,1,h-1.59,3.32,0,0,0,leaves);
 shape(sail,i%2?0xdf7757:0xcedae6,x,1.48,z-.14,1,h-2.45,3.25,PI,0,0,leaves);
}
for(const s of [-1,1]){
 B(0xca9275,-52,.41,s*101,156,.82,.42);
 wall(-52,s*101,156,.42);
}
B(0xb28878,-127,.5,0,.5,1,202);
// Boulevard furniture and low planters framing the hotel entrances.
for(const z of [-76,-46,-11,17,43,68]){
 for(let i=0;i<5;i++)B(0x995935,9.15+.09*i,.51,z+.24,.085,.073,1.94);
 for(let i=0;i<5;i++)B(0x975238,9.54,.52+i*.073,z+.24,.08,.055,1.94,0,.09);
 for(const a of [-1,1]){
  B(navy,9.49,.25,z+.24+a*.76,.088,.5,.097);
  B(navy,9.49,.434,z+.24+a*.76,.58,.087,.122);
 }
 C(0x354151,9.55,.45,z+2,.56,.9,.56);
 C(0x19262f,9.55,.925,z+2,.62,.081,.62);
}
for(const z of [-56,0,56])for(const side of [-1,1]){
 const a=z+side*9.4;
 for(const s of [-1,1]){
  const f=a+s*5.96;
  B(0xc6aaa0,-10.88,.41,f,1,.62,3.54);
  B(0x604635,-10.88,.74,f,.91,.05,3.38);
  for(let j=0;j<14;j++){
   const t=f-1.48+j*.224;
   shape(ball,j%3?0x446631:0x637535,-10.85,.89+rand()*.22,t,.68,.58,.68);
   if(j%2===0)shape(ball,0xc65566,-10.6,1.15,t,.18,.17,.21);
  }
 }
}
for(const z of zs){
 const p=z+6.5;
 C(0x39424f,6.51,2.91,p,.179,5.82,.179);
 B(0x424556,4.05,5.731,p,5.03,.14,.132);
 B(0x383238,2.41,5.22,p,.48,1.23,.36);
 for(let j=0;j<3;j++){
  const c=[0x59272c,0x735737,0x79ffd0][j];
  shape(round,c,2.41,5.61-j*.39,p+.21,.246,.107,.246,0,0,PI/2,lit);
 }
}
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
// Build the sports coupe as a series of transverse sections. The rear deck,
// shoulders and rocker panels have separate contours around the wheel wells.
const envTarget=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
const reflections=envTarget.texture;
function lacquer(color,reflectivity){
 return new T.MeshPhongMaterial({color,specular:0xc49071,shininess:57,envMap:reflections,reflectivity,combine:T.MixOperation});
}
const enamel= lacquer(0xc91326,.165),glass=lacquer(0x071521,.28),rim=lacquer(0x666a78,.37);
function skin(parent,mat,lines){
 const data=[],tri=[];
 const width=lines[0].length;
 lines.forEach((row,i)=>row.forEach(([x,y,z],j)=>{
  const k=i*width+j;data.push(x,y,z);
  if(i&&j)tri.push(k-width-1,k-1,k,k-width-1,k,k-width);
 }));
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3));geo.setIndex(tri);
 geo.computeVertexNormals();
 const o=mesh(parent,geo,mat,0,0,0);o.castShadow=true;return o;
}
function coupe(trafficColor){
 const g=new T.Group();scene.add(g);
 const dark=0x12141e;
 const box=(color,...a)=>part(g,cube,color,...a);
 const panel=(mat,...a)=>{const o=mesh(g,cube,mat,...a);o.castShadow=true;return o};
 const black=lacquer(0x0d0f16,.12);
 const sections=[
  [-2.31,.75,.595,.62],[-2.23,.91,.68,.685],[-2.05,.99,.76,.75],
  [-1.71,1.04,.88,.79],[-1.37,1.047,.93,.819],[-1,1.01,.888,.84],
  [-.65,.976,.852,.864],[0,.973,.832,.884],[.65,1.005,.882,.914],
  [1.03,1.065,.97,.956],[1.39,1.083,1.046,.961],[1.7,1.076,1.032,.971],
  [2,1.023,.984,.96],[2.18,.955,.938,.941],[2.23,.87,.905,.93]
 ];
 skin(g,enamel,sections.map(([z,w,h,m])=>[
  [-w*.91,.24,z],[-w*.99,.4,z],[-w,.69,z],[-w*.995,h-.06,z],[-w*.947,h,z],[-w*.85,h+.018,z],[-w*.69,m,z],
  [0,m+.036,z],[w*.69,m,z],[w*.85,h+.018,z],[w*.947,h,z],[w*.995,h-.06,z],[w,.69,z],[w*.99,.4,z],[w*.91,.24,z]
 ]));
 const roof=[[-1.03,.863,.845],[-.84,.844,.975],[-.36,.744,1.292],[-.22,.726,1.343],
  [.04,.719,1.367],[.46,.72,1.355],[.64,.735,1.323],[1.18,.826,1.086],[1.46,.863,.952]];
 skin(g,glass,roof.map(([z,w,y])=>[[-.925,.841,z],[-w,y-.021,z],[0,y+.013,z],[w,y-.021,z],[.925,.841,z]]));
 skin(g,enamel,roof.slice(2,7).map(([z,w,y])=>[[-w-.018,y-.025,z],[-w+.055,y+.006,z],[0,y+.035,z],[w-.055,y+.006,z],[w+.018,y-.025,z]]));
 panel(enamel,0,.565,2.192,1.78,.68,.078);
 panel(enamel,0,.469,-2.267,1.53,.29,.075);
 box(dark,0,.414,-2.312,1.14,.22,.04);
 panel(black,0,.734,2.235,1.793,.265,.032);
 panel(black,0,.318,2.212,1.84,.186,.117);
 panel(black,0,.239,2.236,1.93,.043,.152);
 panel(tail,0,.798,2.261,1.708,.019,.023);
 for(const s of [-1,1]){
  const pillar=roof.map(([z,w,y])=>[[s*(w-.041),y+.013,z],[s*(w+.021),y-.007,z],[s*(w+.054),y-.066,z]]);
  skin(g,enamel,s>0?pillar:pillar.map(row=>row.reverse()));
  panel(black,s*.99,.239,0,.117,.087,2.46);
  panel(black,s*.862,1.054,.416,.09,.448,.072).rotation.z=s*.38;
  panel(enamel,s*1.027,.956,-.608,.249,.117,.186).rotation.y=s*.22;
  panel(black,s*.993,.735,.42,.023,.034,.226);
  for(let i=0;i<2;i++){
   panel(tail,s*.624,.758-i*.054,2.268,.448,.023,.023).rotation.z=s*.068;
   panel(headlamp,s*.638,.629-i*.05,-2.314,.324,.032,.02);
   const x=s*(.587+i*.184);
   const pipe=mesh(g,round,rim,x,.348,2.276,.171,.128,.171);pipe.rotation.x=PI/2;
   part(g,round,dark,x,.348,2.345,.13,.012,.13).rotation.x=PI/2;
  }
  for(const a of [-1,1]){
   if(trafficColor){
    part(g,round,dark,s*.977,.363,a*1.44,.743,.245,.743).rotation.z=PI/2;
    part(g,round,0x868889,s*1.105,.363,a*1.44,.465,.022,.465).rotation.z=PI/2;
    part(g,round,dark,s*1.12,.363,a*1.44,.253,.03,.253).rotation.z=PI/2;
    continue;
   }
   const wheel=new T.Group();g.add(wheel);wheel.position.set(s*.972,.378,a*1.44);
   wheel.rotation.y=s*PI/2;wheels.push([wheel,s]);
   mesh(wheel,tire,rubber,0,0,0).castShadow=true;
   part(wheel,round,dark,0,0,.035,.592,.185,.592).rotation.x=PI/2;
   mesh(wheel,lip,rim,0,0,.142);
   mesh(wheel,round,rim,0,0,.14,.124,.048,.124).rotation.x=PI/2;
   for(let j=0;j<9;j++){
    const angle=j*tau/9;
    mesh(wheel,cube,rim,.155*cos(angle),.155*sin(angle),.141,.21,.031,.031).rotation.z=angle+.23;
   }
  }
 }
 if(trafficColor){
  const paint=new T.MeshLambertMaterial({color:trafficColor});
  const windows=new T.MeshLambertMaterial({color:0x28364b});
  for(const o of g.children){
   if(o.material===enamel)o.material=paint;
   if(o.material===glass)o.material=windows;
  }
  box(ivory,0,.63,2.271,.4,.167,.022);
  combine(g);
  return g;
 }
 const plate=document.createElement('canvas');plate.width=256;plate.height=112;
 const c=plate.getContext('2d');c.fillStyle='#141820';c.fillRect(0,0,256,112);
 c.textAlign='center';c.fillStyle='#f8e2ba';c.font='bold 22px sans-serif';c.fillText('SUNWARD',128,25);
 c.font='bold 61px sans-serif';c.fillText('SOL 01',128,89);
 const map=new T.CanvasTexture(plate);map.colorSpace=T.SRGBColorSpace;
 mesh(g,new T.PlaneGeometry(.441,.198),new T.MeshBasicMaterial({map}),0,.641,2.281);
 for(let i=-2;i<=2;i++)box(dark,i*.172,.285,2.275,.029,.142,.158);
 for(let i=-3;i<=3;i++)panel(black,i*.225,.975,1.966,.06,.019,.28);
 panel(black,0,1.041,2.141,1.98,.037,.182).rotation.x=-.09;
 for(const s of [-1,1])box(dark,s*.638,.986,2.132,.031,.125,.087);
 return g;
}
const wheels=[],rubber=new T.MeshLambertMaterial({color:0x111116});
const tire=new T.TorusGeometry(.302,.082,10,28),lip=new T.TorusGeometry(.256,.018,8,28);
const headlamp=new T.MeshBasicMaterial({color:0xe2faff});
const tail=new T.MeshBasicMaterial({color:0xff3460});
// One draw for each traffic car instead of drawing its fittings separately.
function combine(group,material=trafficPaint){
 const positions=[],normals=[],colors=[];
 const parts=group.children.filter(o=>o.isMesh);
 if(parts.length<2)return;
 for(const child of parts){
  child.updateMatrix();
  const g=child.geometry.clone().applyMatrix4(child.matrix);
  const a=g.index?g.toNonIndexed():g;
  positions.push(...a.attributes.position.array);normals.push(...a.attributes.normal.array);
  for(let i=0;i<a.attributes.position.count;i++)colors.push(...child.material.color.toArray());
 }
 const g=new T.BufferGeometry();
 for(const [name,values] of Object.entries({position:positions,normal:normals,color:colors}))g.setAttribute(name,new T.Float32BufferAttribute(values,3));
 group.remove(...parts);mesh(group,g,material,0,0,0).castShadow=true;
}
const trafficPaint=new T.MeshPhongMaterial({vertexColors:true,shininess:22,specular:0x64575a});
const auto=coupe();
auto.position.set(save.x,0,save.z);auto.rotation.y=-save.yaw;
// Soft contact shading stays under vehicles and feet even in Eco mode.
const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=64;
const brush=shadeCanvas.getContext('2d'),fade=brush.createRadialGradient(32,32,3,32,32,32);
fade.addColorStop(0,'rgba(12,9,14,.86)');fade.addColorStop(.55,'rgba(16,9,20,.56)');fade.addColorStop(1,'rgba(14,9,10,0)');
brush.fillStyle=fade;brush.fillRect(0,0,64,64);
const shadeMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false});
const stamp=new T.PlaneGeometry();
function shadow(g,w,d){mesh(g,stamp,shadeMat,0,.035,0,w,d).rotation.x=-PI/2}
shadow(auto,3.56,6.3);
const fabric=new T.MeshLambertMaterial({vertexColors:true});
const profiles=new Map();
function form(parent,key,color,x,y,z,depth,rows){
 if(!profiles.has(key))profiles.set(key,new T.LatheGeometry(rows.map(([y,r])=>new T.Vector2(r,y)),14));
 return part(parent,profiles.get(key),color,x,y,z,1,1,depth);
}
function person(shirt,skin){
 const g=new T.Group(),torso=new T.Group();scene.add(g);g.add(torso);
 const hair=0x241c1e,jeans=0x273349;
 shadow(g,1.04,.79);
 form(torso,'shirt',shirt,0,0,0,.654,[[.851,.018],[.86,.213],[.89,.224],[1,.203],[1.17,.211],[1.32,.254],[1.39,.256],[1.442,.184],[1.478,.1],[1.474,0]]);
 part(torso,round,skin,0,1.487,0,.161,.154,.161);
 form(torso,'head',skin,0,1.502,-.018,1.12,[[0,.042],[.023,.082],[.107,.111],[.194,.108],[.243,.079],[.258,0]]);
 part(torso,ball,hair,0,1.698,.004,.241,.181,.268);
 part(torso,ball,hair,0,1.638,.058,.215,.188,.157);
 part(torso,ball,skin,0,1.596,-.137,.035,.051,.042);
 part(torso,ball,jeans,0,.858,0,.38,.216,.265);
 const limbs=[];
 for(const s of [-1,1]){
  part(torso,ball,skin,s*.111,1.611,0,.038,.069,.048);
  part(torso,ball,0x211e22,s*.043,1.633,-.127,.086,.052,.027);
  const leg=new T.Group(),knee=new T.Group(),arm=new T.Group(),elbow=new T.Group();
  g.add(leg);torso.add(arm);arm.add(elbow);leg.add(knee);
  leg.position.set(s*.103,.875,0);arm.position.set(s*.217,1.361,0);
  knee.position.y=-.408;elbow.position.y=-.288;
  form(leg,'thigh',jeans,0,0,0,1.12,[[-.452,.046],[-.405,.071],[-.314,.076],[-.13,.095],[0,.098],[.053,.055]]);
  form(knee,'calf',jeans,0,0,0,1.22,[[-.386,.059],[-.348,.065],[-.265,.059],[-.142,.075],[0,.069],[.029,.053]]);
  part(knee,ball,ivory,0,-.397,-.057,.149,.121,.292);
  part(knee,cube,0x303543,0,-.443,-.055,.136,.034,.244);
  arm.rotation.z=s*.09;
  form(arm,'sleeve',shirt,0,0,0,1.09,[[-.184,.078],[-.159,.081],[-.054,.088],[.017,.075],[.057,.046],[.072,0]]);
  part(arm,ball,skin,0,-.21,0,.119,.26,.129);
  form(elbow,'forearm',skin,0,0,0,1,[[-.253,.038],[-.202,.039],[-.081,.058],[0,.05],[.04,.027]]);
  part(elbow,ball,skin,0,-.282,0,.086,.152,.095);
  for(const bone of [arm,knee,elbow])combine(bone,fabric);
  limbs.push({leg,arm,knee,elbow,s});
 }
 combine(torso,fabric);
 g.userData.stride=(t,phase=0)=>{
  for(const {leg,arm,knee,elbow,s} of limbs){
   leg.rotation.x=s*t;
   knee.rotation.x=-max(0,s*phase)*.93;
   arm.rotation.x=-s*t*.88;
   elbow.rotation.x=.19+abs(t)*.63;
  }
  torso.position.y=abs(t)*.056;torso.rotation.y=.165*t;
 };
 return g;
}
const player=person(0x1e6369,0x9c5d3e);
const jacket=player.children[0];
part(jacket,cube,0x453028,.024,1.24,.159,.066,.541,.023).rotation.z=.486;
part(jacket,ball,0x392c2a,.114,1.016,.153,.295,.225,.139);
part(jacket,cube,0xa57547,.114,1.039,.22,.226,.016,.017);
part(jacket,ball,0x172237,0,1.731,0,.259,.143,.29);
part(jacket,ball,0x172237,0,1.702,-.126,.235,.026,.216);
player.visible=false;
const traffic=[],walkers=[];
for(let i=0;i<7;i++){
 const obj=coupe([0x3599ae,ivory,0x675498,0xeda734][i%4]);
 obj.scale.set(.955,i%2?1.12:.98,i%3?1:.93);
 const s=i%2?1:-1;obj.position.set(xs[i%3]-s*2.7,0,-89+25*i);obj.rotation.y=s===1?PI:0;
 shadow(obj,3.32,6.2);traffic.push({obj,s,speed:5+rand()*3});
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
 if(paused)renderer.render(scene,camera);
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
  for(const [wheel,s] of wheels)wheel.rotation.z+=s*speed*dt/.385;
  yaw+=steer*clamp(speed/4,-1,1)*dt*2.04/(1+abs(speed)*.035);
  auto.rotation.y=-yaw;dx=sin(yaw)*speed*dt;dz=-cos(yaw)*speed*dt;
 }else{
  const mag=hypot(steer,push);
  speed=mag<.15?0:mag*5.4;
  const angle=yaw+pan+Math.atan2(steer,push);
  dx=sin(angle)*speed*dt;dz=-cos(angle)*speed*dt;
  if(speed)player.rotation.y=-angle;
  player.userData.stride(sin(time*11)*speed*.117,cos(time*11)*speed*.14);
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
  q.z+=w.s*1.32*dt;q.y=q.x>12?-.04:zs.some(z=>abs(z-q.z)<6)&&q.x<0?0:.14;w.obj.rotation.y=w.s===1?PI:0;
  w.obj.userData.stride(sin(time*6+q.x)*.37,cos(time*6+q.x)*.38);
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
 sun.target.position.copy(p);sun.position.set(p.x+32,34,p.z-68);
}
// Capture the local architecture into one reflection probe after textures load.
function capture(){
 const probe=new T.CubeCamera(.3,340,envTarget);
 probe.position.set(2,2.1,56);
 const shadows=renderer.shadowMap.enabled;
 renderer.shadowMap.enabled=false;auto.visible=false;
 sky.position.copy(probe.position);
 probe.update(renderer,scene);
 auto.visible=true;renderer.shadowMap.enabled=shadows;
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
loading.onLoad=()=>{capture();frame(performance.now());$('load').hidden=true};
