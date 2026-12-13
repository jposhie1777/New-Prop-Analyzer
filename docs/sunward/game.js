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
scene.fog=new T.FogExp2(0xf3c8aa,.00465);
const sun=new T.DirectionalLight(0xffd49e,3.55);
sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:165});
sun.shadow.normalBias=.035;sun.shadow.bias=-.0004;
scene.add(sun,sun.target,new T.HemisphereLight(0xc8dbff,0xab9686,1.65));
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
 const vec3 lightDir=vec3(.327,.142,-.934);
 vec3 skyColor(vec3 d){
   vec2 uv=vec2(.61+atan(d.x,-d.z)*.159155-.068, .51+asin(clamp(d.y,-1.,1.))*.31831);
   vec3 sky=texture2D(horizon,uv).rgb;
   float r=length(d-normalize(lightDir));
   sky=mix(sky*vec3(1.17,.9,.76),sky*vec3(.42,.695,.98),smoothstep(.05,.415,d.y));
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
// Road water samples a reduced, mirrored view of the street. Reproject
// through the last camera pose between updates to keep the reflections stable.
const mirror=new T.PerspectiveCamera(), reflected=new T.WebGLRenderTarget(256,384);
const waterMatrix=new T.Matrix4(),wet={value:0};
const linePaint=new T.MeshLambertMaterial();
linePaint.onBeforeCompile=s=>{
 s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float wear=fract(sin(dot(floor(vPaint*22.),vec2(5.323,9.917)))*2471.53);
 diffuseColor.rgb*=.39+.36*smoothstep(.05,.23,wear);`);
 s.fragmentShader='varying vec2 vPaint;\n'+s.fragmentShader;
 s.vertexShader='varying vec2 vPaint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPaint=(instanceMatrix*vec4(position,1.)).xz;');
};
function markings(c,...p){shape(cube,c,...p,0,0,0,linePaint)}
function rain(mat){
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uWater:{value:reflected.texture},uMirror:{value:waterMatrix},uWet:wet});
  s.vertexShader='varying vec3 street;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstreet=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader=`
   varying vec3 street;
   uniform mat4 uMirror;
   uniform float uWet;
   uniform sampler2D uWater;
   float hashRoad(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float patches(vec2 p){
    vec2 uv=fract(p),i=floor(p);
    uv=uv*uv*(3.-2.*uv);
    return mix(mix(hashRoad(i),hashRoad(i+vec2(1,0)),uv.x),
     mix(hashRoad(i+vec2(0,1)),hashRoad(i+1.),uv.x),uv.y);
   }
  `+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(uWet>.01){
     vec2 p=street.xz;
     float curb=min(abs(abs(mod(p.x+28.,56.)-28.)-5.5),abs(abs(mod(p.y,56.)-28.)-5.5));
     float n=patches(p*vec2(1.6,.66))+.35*patches(p*5.7)+.14*patches(p*17.);
     float water=smoothstep(.9,1.13,n*.64+.59*(1.-smoothstep(.1,1.,curb)));
     vec4 clip=uMirror*vec4(street,1.);
     vec2 uv=clip.xy/clip.w*.5+.5;
     float edge=smoothstep(.0,.048,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
     vec3 reflectedColor=texture2D(uWater,uv+vec2(n-.78,normal.x)*mix(.016,.003,water)).rgb;
     float f=pow(1.-abs(normalize(street-cameraPosition).y),3.);
     float w=uWet*edge*(.003+n*f*.07+water*(.32+.53*f));
     outgoingLight=mix(outgoingLight*(1.-.24*water),reflectedColor,w);
    }
    #include <opaque_fragment>
  `);
 };
}
let lastReflection=-1;
const direction=vec();
function reflectRoad(now){
 const high=save.quality==='High';
 if(save.quality==='Eco'||(!high&&ratio<1)){wet.value=0;return}
 if(wet.value&&now-lastReflection<(high?55:128))return;
 lastReflection=now;
 const width=high?384:224;
 reflected.setSize(width,Math.min(800,Math.round(width/camera.aspect)));
 camera.getWorldDirection(direction);
 mirror.position.copy(camera.position);mirror.position.y*=-1;
 direction.y*=-1;
 mirror.lookAt(direction.add(mirror.position));
 mirror.projectionMatrix.copy(camera.projectionMatrix);
 mirror.updateMatrixWorld();
 waterMatrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
 const enabled=renderer.shadowMap.enabled;
 renderer.shadowMap.enabled=false;mirror.layers.set(2);
 renderer.setRenderTarget(reflected);renderer.render(scene,mirror);renderer.setRenderTarget(null);
 renderer.shadowMap.enabled=enabled;wet.value=1;
}
sky.layers.enable(2);
const sand=texture('coast_sand_01'),asphalt=texture('asphalt_02'),pavers=texture('concrete_pavement_02');
function ground(c,x,z,w,d,y=0){
 const base=c===0x524e60?asphalt:c===0xe6ba8a?sand:pavers;
 const scale=base===asphalt?8.3:base===sand?4:3;
 const map=base;map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 const surface=cube.clone(),uv=surface.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/scale,uv.getY(i)*d/scale);

 const mat=base===asphalt?new T.MeshPhongMaterial({map,color:0xa7a5a3,specular:0x987a61,shininess:26,bumpMap:map,bumpScale:.019})
 :new T.MeshLambertMaterial({map,color:base===sand?0xfff5e2:0xe1d8da});
 if(base===asphalt)rain(mat);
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
  markings(0xffc25c,x,.016,z,.12,.02,3);
  for(const s of [-1,1])markings(white,x+s*5.45,.016,z,.09,.02,5.96);
 }
 for(const z of zs)for(const side of [-1,1])for(let i=-4;i<=4;i++)
  markings(white,x+i*1.15,.021,z+side*7,.59,.02,2.4);
}
for(const z of zs)for(let x=-106;x<0;x+=6)if(xs.every(a=>abs(a-x)>7)){
 markings(0xffc25c,x,.016,z,3,.02,.12);
 for(const s of [-1,1])markings(white,x,.016,z+s*5.45,6,.02,.09);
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
 const panel=mesh(scene,new T.PlaneGeometry(10,1.92),new T.MeshBasicMaterial({map}),x,y,z);panel.rotation.y=PI/2;panel.layers.enable(2);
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
const suiteMap=texture('suites');suiteMap.anisotropy=4;suiteMap.wrapT=T.RepeatWrapping;
const suiteGlass=new T.MeshBasicMaterial({map:suiteMap});
const suiteRows=Array.from({length:4},(_,row)=>{
 const g=cube.clone(),uv=g.attributes.uv;
 for(let j=0;j<uv.count;j++)uv.setY(j,(row+uv.getY(j))*.25);
 return g;
});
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
    if(n>=6||n%3===0)shape(suiteRows[(j+n)%4],n%2?0xffffff:0xd6d9e3,x+s*15.589,y-.07,cz,.167,2.86,16.42,0,0,0,suiteGlass);
    else for(let i=-2;i<=2;i++)windowBox(x+s*15.56,y,cz+i*3.23,.15,1.91,2.75);
    for(let i=-4;i<=4;i++)windowBox(x+i*3.24,y,cz+s*8.83,2.49,1.91,.13);
    if(n%2===0&&n<6){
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
// Vary the massing and setbacks while keeping the boulevard sightline open.
const skylinePalette=[0x9fc2d5,0xdaaf86,0xb3b3b5,0x7ca0ae,0xd2c6b7];
const radiusGlass=new T.CylinderGeometry(.5,.5,1,22);
const cliffMap=texture('suites');cliffMap.wrapT=T.RepeatWrapping;cliffMap.repeat.set(3,4);
const apartments=new T.MeshLambertMaterial({map:cliffMap});
function highrise(x,z,h,w,id){
 const tint=skylinePalette[id%5],rounded=id%4===0;
 const shell=rounded?radiusGlass:cube,glass=id%3===0?apartments:facade;
 const roof=h*.86;
 shape(shell,tint,x,roof/2,z,w,roof,w,0,0,0,glass);
 const spacing=id%2?3.35:5.9;
 for(let y=3;y<roof;y+=spacing)shape(shell,id%2?0xdfd8c8:0x8da5ad,x,y,z,w+.68,.29,w+.68);
 shape(shell,0xe7d9be,x,roof,z,w+.86,.63,w+.86);
 shape(shell,tint,x,roof+h*.068,z,w*.72,h*.136,w*.72,0,0,0,facade);
 shape(shell,0xc4bda9,x,h,z,w*.75,.46,w*.75);
 B(0x5b6471,x,h+.99,z,w*.43,1.98,w*.51);
 if(id%3===1){
  C(navy,x,h+3.7,z,.17,7.4,.17);
  glow(0xff5742,x,h+7.46,z,.22,.25,.22);
 }
 if(!rounded)for(const a of [-1,1])for(const b of [-1,1])
  B(0xc1b9ae,x+w*.49*a,roof*.5,z+w*.49*b,.51,roof,.51);
}
for(const s of [-1,1]){
 for(let row=0;row<2;row++)for(let i=0;i<8;i++){
  const x=-20-22*i+row*8;
  highrise(x,s*(124+row*52+rand()*16),15+rand()*39+row*18,13+rand()*6,i+row*9);
 }
 // A low harbor crossing and far shore behind the waterfront.
 B(0x757c86,-13,4,s*191,154,1.1,8);
 for(let k=-5;k<5;k++)B(0x7c878a,k*13,1.66,s*191,1.44,4,4);
 for(const k of [-1,1]){
  B(ivory,18*k,13,s*191,1.21,26,2.1);
  for(let j=1;j<6;j++)for(const d of [-1,1]){
   const run=3*j,rise=20-j;
   B(ivory,18*k+d*run*.5,4.4+rise*.5,s*191,.09,hypot(run,rise),.09,0,d*Math.atan2(run,rise));
  }
 }
 for(let i=0;i<8;i++)highrise(-46+i*11,s*(231+rand()*20),22+rand()*69,10,i+12);
}
for(let i=0;i<13;i++)highrise(-151-rand()*31,-128+i*21,20+rand()*48,16,i);
// Tapered trunks with alternating ridges and curved, individually split leaflets.
const trunkPoints=[];
for(let i=0;i<30;i++){
 const y=i/30,r=.144+.164*Math.exp(-y*18)-.049*y;
 trunkPoints.push(new T.Vector2(r,y),new T.Vector2(r+.024,y+.022));
}
const bark=new T.LatheGeometry(trunkPoints,9);
// One shared alpha-tested leaflet atlas over curved fronds. This keeps
// hundreds of thin individual tips without hundreds of triangles per leaf.
const blades=document.createElement('canvas');
blades.width=768;blades.height=320;
const ink=blades.getContext('2d');
ink.fillStyle='#b4a667';
ink.beginPath();ink.moveTo(0,155);ink.lineTo(765,160);ink.lineTo(0,165);ink.fill();
for(const s of [-1,1])for(let i=0;i<63;i++){
 const u=i/63,x=666*u;
 const y=160+s*(36+110*Math.pow(sin(PI*u),.6))*(.72+.26*rand());
 const tip=x+45+u*42+rand()*21;
 const g=ink.createLinearGradient(x,160,tip,y);
 g.addColorStop(0,'#9da445');g.addColorStop(.38,i%3?'#7a8936':'#adad53');g.addColorStop(1,i%6?'#374c24':'#85582a');
 ink.fillStyle=g;
 ink.beginPath();ink.moveTo(x,160);ink.quadraticCurveTo(x+24,159+(y-160)*.52,tip,y);
 ink.quadraticCurveTo(x+41,160+(y-160)*.45,x+12+rand()*9,160);ink.fill();
}
const feather=new T.CanvasTexture(blades);feather.colorSpace=T.SRGBColorSpace;feather.anisotropy=4;
const frond=new T.PlaneGeometry(1,1,12,2),bladePos=frond.attributes.position;
for(let i=0;i<bladePos.count;i++){
 const a=bladePos.getX(i)+.5,b=bladePos.getY(i);
 bladePos.setXYZ(i,a,4.7*a-5.92*a*a-abs(b)*.66,b);
}
frond.computeVertexNormals();
const leaves=new T.MeshLambertMaterial({side:T.DoubleSide});
const canopy=new T.MeshLambertMaterial({side:T.DoubleSide,map:feather,alphaTest:.35,emissive:0x111909,emissiveMap:feather});
function palm(x,z){
 const h=6.6+rand()*3.66,lean=.84*sin(z*1.92),cx=x+lean;
 shape(bark,0x93715a,x,.05,z,1,h,1,0,-lean/h);
 for(let j=0;j<21;j++){
  const pitch=.052*j-.48+.1*rand();
  shape(frond,[0xcfdbbe,0xc4c4af,0xfff6c4,0xc7d9a8][j%4],cx,h,z,2.65+rand(),.9+rand()*.46,1.27,j*2.4+z,pitch,0,canopy);
 }
 for(let j=0;j<7;j++)shape(ball,0x735332,cx+.24*cos(j*2.4),h-.24-.28*rand(),z+.24*sin(j*2.4),.26,.39,.26);
 wall(x,z,.48,.48);
}
for(let z=-94;z<100;z+=12)palm(10.5,z);
for(const x of [-8,-64,-104,-48])for(const z of [-72,-40,-15,15,40,72])palm(x,z);
const lantern=new T.CylinderGeometry(.258,.146,.524,8);
const hood=new T.ConeGeometry(.344,.236,8);
const bronze=0x282834;
for(let z=-94;z<100;z+=12){
 const x=6.86;
 C(bronze,x,2.06,z,.107,4.12,.107);
 for(const [y,r,h] of [[.22,.35,.41],[.49,.26,.17],[.66,.19,.24],[3.74,.18,.16],[3.92,.32,.1],[4.5,.58,.073],[4.79,.112,.16]])
  C(bronze,x,y,z,r,h,r);
 shape(lantern,0xffdea3,x,4.23,z,1,1,1,0,0,0,lit);
 shape(hood,bronze,x,4.63,z,1,1,1);
 for(const s of [-1,1])for(const a of [-1,1])
  B(bronze,x+s*.143,4.23,z+a*.143,.024,.58,.024,0,-s*.139,a*.139);
 wall(x,z,.26,.26);
}
// Additive halos occupy only a few pixels around the bulbs. Depth testing
// keeps the effect behind passing vehicles and architecture.
const lens=document.createElement('canvas');lens.width=lens.height=96;
const pen=lens.getContext('2d'),falloff=pen.createRadialGradient(48,48,0,48,48,48);
for(const [r,a] of [[0,1],[.12,.78],[.23,.34],[.44,.114],[1,0]])
 falloff.addColorStop(r,'rgba(255,255,255,'+a+')');
pen.fillStyle=falloff;pen.fillRect(0,0,96,96);
const lensMap=new T.CanvasTexture(lens);
function haloMaterial(color,opacity){
 return new T.SpriteMaterial({map:lensMap,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
}
const amber=haloMaterial(0xffb451,.92),ruby=haloMaterial(0xff1223,.71),beam=haloMaterial(0xffebc8,.88);
function halo(parent,material,x,y,z,w,h){
 const light=new T.Sprite(material);
 light.scale.set(w,h,1);light.position.set(x,y,z);parent.add(light);return light;
}
const bulbs=[];
for(let z=-94;z<100;z+=12)bulbs.push(halo(scene,amber,6.86,4.25,z,2.15,2.15));
for(const lamp of bulbs)lamp.userData.z=lamp.position.z;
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
// Terminate each drivable coastal lane in a waterfront lookout.
const arch=new T.TorusGeometry(2.26,.196,8,48);
for(const s of [-1,1]){
 const z=s*96;
 B(0xd8cfc8,0,.26,z,10.6,.29,4.3);
 C(0x504544,0,.72,z,4.9,.77,4.9);
 C(0xd7b98b,0,1.13,z,5.05,.11,5.05);
 for(let i=0;i<3;i++)shape(arch,[0xe9ad55,0x4d9d98,0xea773b][i],0,3.29,z,1,1,1,-.74+i*.74,0,.34*i);
 wall(0,z,5.1,4.54);
 for(const a of [-1,1]){
  palm(a*5.02,z);palm(a*8.13,z+s*1.8);
  for(let i=0;i<13;i++)shape(frond,i%3?0xb2c884:0xffac8e,a*(3+i*.385),.57,z-s,1.5,.67,.86,2.4*i,.49,0,canopy);
  B(0xdac0a3,a*5.51,.43,z,5.91,.72,2.68);
  for(let i=0;i<3;i++){
   const x=a*(2.6+i*1.14);
   C(0x303541,x,.67,z-2.19*s,.17,1.07,.17);
   C(0xf0bf54,x,1.05,z-2.19*s,.182,.116,.182);
  }
 }
 for(let j=-118;j<=4;j+=4){
  B(0x394357,j,.83,s*100,.071,1.54,.071);
  for(const y of [.57,1,1.46])B(0x394357,j+2,y,s*100,4,.054,.063);
 }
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
// The café image is confined to glazing. Tables, awnings and balcony rails
// are geometry so they retain parallax when walking past.
const cafeMap=texture('cafe');cafeMap.anisotropy=4;
const foyer=new T.MeshBasicMaterial({map:cafeMap});
const canopyTop=new T.ConeGeometry(1.31,.5,10);
for(const z of [-56,0,56])for(const side of [-1,1]){
 const cz=z+side*9.4;
 for(let i=-1;i<=1;i++){
  shape(cube,i===0?0xffffff:0xd1c2be,-12.315,1.93,cz+i*5.43,.1,3.47,5.39,0,0,0,foyer);
  B(0x873a2e,-11.35,3.46,cz+i*5.42,2.23,.117,5.4,0,-.205);
  for(let j=-4;j<=4;j++)B(ivory,-11.35,3.53,cz+i*5.42+j*.58,2.23,.057,.236,0,-.205);
  B(0x983e37,-10.252,3.14,cz+i*5.42,.088,.223,5.4);
  for(let j=-3;j<=3;j++)shape(ball,0xffcc76,-10.37,3,cz+i*5.42+j*.73,.082,.095,.082,0,0,0,lit);
 }
 for(const a of [-1,1]){
  const f=cz+a*2.26;
  C(0x53342c,-9.91,.57,f,.085,.91,.085);
  C(0x985533,-9.91,1.008,f,1.165,.085,1.165);
  C(0xe0b578,-9.91,1.66,f,.049,1.26,.049);
  shape(canopyTop,side>0?0xede0c6:0xc78354,-9.91,2.48,f,1,1,1);
  for(const b of [-1,1]){
   const k=f+b*.897;
   C(0x4a3328,-9.91,.391,k,.062,.52,.062);
   C(0x9b5b33,-9.91,.625,k,.504,.072,.504);
   B(0x623c29,-9.91,.877,k+b*.22,.46,.501,.076);
  }
  wall(-9.91,f,1.14,2.23);
 }
 for(let i=-1;i<=1;i++){
  const f=cz+i*7.2;
  const x=-9.35;
  C(0x9d674a,x,.47,f,.774,.74,.774);
  for(let j=0;j<11;j++)shape(frond,j%3===0?0xea5b79:0xe5f6de,x,.846,f,.88,.29,.535,j*2.4,j*.081,0,canopy);
 }
 for(let h=7;h<=(side>0?16:10);h+=3){
  B(ivory,-11.97,h,cz,.957,.164,17.31);
  for(const y of [.43,.7,1])B(bronze,-11.537,h+y,cz,.063,.045,17.31);
  for(let j=-8;j<=8;j++)B(bronze,-11.537,h+.5,cz+j,.049,1,.049);
 }
}
for(let z=-94;z<100;z+=4){
 if(abs(z)<3||abs(z-56)<3||abs(z+56)<3)continue;
 B(0xf0d5ae,11.92,.37,z,.53,.48,3.97);
 for(let j=0;j<7;j++)shape(frond,j%2?0xffefba:0xaec3ba,11.96,.58,z+j*.51-1.42,.54,.209,.35,1.42*j,.31,0,canopy);
}
for(const {g,mat,items} of batches.values()){
 const m=new T.InstancedMesh(g,mat,items.length);m.castShadow=mat!==lit;m.receiveShadow=true;
 items.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)});scene.add(m);
 if(mat!==linePaint&&g!==ball&&mat!==canopy)m.layers.enable(2);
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
 return new T.MeshPhongMaterial({color,specular:0xffe0cc,shininess:82,envMap:reflections,reflectivity,combine:T.MixOperation});
}
const enamel= lacquer(0x970916,.139),glass=lacquer(0x06131c,.288),rim=lacquer(0x666a78,.37);
// Clear-coat highlights strengthen along oblique edges of the body.
enamel.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_fragment>',`
  float edgeLight=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
  float coat=reflectivity+.36*edgeLight;
  #define reflectivity coat
  #include <envmap_fragment>
  #undef reflectivity
 `);
};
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
 panel(enamel,0,.571,2.192,1.78,.68,.078);
 // Wrap a lip over the rear fascia, with a recessed diffuser below.
 skin(g,enamel,[[2.16,.982],[2.236,.959],[2.259,.931],[2.25,.891]].map(([z,y])=>[
   [-.911,y-.037,z-.052],[-.79,y-.009,z],[0,y,z+.01],[.79,y-.009,z],[.911,y-.037,z-.052]
 ]));
 panel(black,0,.521,2.242,1.72,.049,.047);
 for(const a of [-1,1]){
  panel(black,a*.663,.405,2.248,.55,.153,.035);
  panel(tail,a*.683,.465,2.27,.302,.016,.016);
 }
 panel(enamel,0,.469,-2.267,1.53,.29,.075);
 box(dark,0,.414,-2.312,1.14,.22,.04);
 panel(black,0,.72,2.235,1.788,.342,.032);
 panel(black,0,.318,2.212,1.84,.186,.117);
 panel(black,0,.239,2.236,1.93,.043,.152);
 panel(tail,0,.822,2.261,1.708,.018,.023);
 for(const s of [-1,1]){
  const pillar=roof.map(([z,w,y])=>[[s*(w-.041),y+.013,z],[s*(w+.021),y-.007,z],[s*(w+.054),y-.066,z]]);
  skin(g,enamel,s>0?pillar:pillar.map(row=>row.reverse()));
  panel(black,s*.99,.239,0,.117,.087,2.46);
  panel(black,s*.862,1.054,.416,.09,.448,.072).rotation.z=s*.38;
  panel(enamel,s*1.027,.956,-.608,.249,.117,.186).rotation.y=s*.22;
  panel(black,s*.993,.735,.42,.023,.034,.226);
  for(let i=0;i<2;i++){
   panel(tail,s*.609,.753-i*.062,2.268,.471,.027,.023).rotation.z=s*.068;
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
 // Fine rear-window heater lines follow the slope of the glass.
 for(let i=0;i<7;i++){
  const z=.714+.097*i,y=1.307-(z-.714)*.442;
  for(const a of [-1,1])panel(black,a*.367,y-.005,z,.74,.003,.004).rotation.z=-a*.043;
 }
 const plate=document.createElement('canvas');plate.width=256;plate.height=112;
 const c=plate.getContext('2d');c.fillStyle='#141820';c.fillRect(0,0,256,112);
 c.textAlign='center';c.fillStyle='#f8e2ba';c.font='bold 22px sans-serif';c.fillText('SUNWARD',128,25);
 c.font='bold 61px sans-serif';c.fillText('SOL 01',128,89);
 const map=new T.CanvasTexture(plate);map.colorSpace=T.SRGBColorSpace;
 mesh(g,new T.PlaneGeometry(.467,.209),new T.MeshBasicMaterial({map}),0,.641,2.281);
 for(let i=-2;i<=2;i++)box(dark,i*.172,.285,2.275,.029,.142,.158);
 
 panel(black,0,1.072,2.141,1.915,.043,.131).rotation.x=-.09;
 for(const s of [-1,1])box(dark,s*.638,.997,2.132,.043,.155,.087);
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
for(const a of [-1,1]){
 halo(auto,ruby,a*.61,.743,2.316,1.07,.439);
 halo(auto,beam,a*.628,.61,-2.37,.86,.44);
}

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
function person(shirt,skin,style=-1){
 const g=new T.Group(),torso=new T.Group();scene.add(g);g.add(torso);
 const hair=[0x241c1e,0x5e3e30,0x2d2118,0xb78147,0x281b18][(style+1)%5],jeans=[0x273349,0x433a38,0xbda877,0x233745,0x22232b,0x756051][(style+1)%6];
 if(style>=0){
  const w=.85+.16*(style%4)/3;
  g.scale.set(w,.91+.12*(style%7)/6,w);
  if(style%4===0){
   part(torso,round,0xdaa965,0,1.725,.006,.432,.03,.432);
   part(torso,round,0xd8a975,0,1.792,.005,.264,.119,.264);
   part(torso,round,0x352739,0,1.758,.006,.272,.048,.272);
  }
  if(style%3===0){
   part(torso,ball,hair,0,1.539,.106,.228,.332,.126);
   part(torso,ball,hair,0,1.735,.152,.126,.137,.121);
  }else if(style%3===1){
   part(torso,ball,0x694635,0,1.209,.166,.371,.47,.216);
   for(const a of [-1,1])part(torso,cube,0x3a2720,a*.14,1.277,-.113,.048,.385,.046);
  }
 }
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
// Estate, cab and compact utility bodies share running gear but have
// distinct roof lines, pillars, glazing and light clusters.
function townCar(color,type){
 const g=new T.Group();scene.add(g);
 const suv=type===1,cab=type===2,van=type===3;
 const paint=materials.get(color)||new T.MeshLambertMaterial({color});
 const trim=0x171b23,window=0x26384a,h=suv?1.72:van?1.89:1.47;
 const box=(c,...args)=>part(g,cube,c,...args);
 const nose=suv||van?.97:.785,back=van?2.01:suv?1.97:1.52;
 const profile=[[-2.22,.81,nose-.11],[-2.09,.947,nose],[-1.53,.994,nose+.045],[-1.1,.98,.988],[0,.971,.972],[1.42,1,.997],[2.05,.966,.96],[2.18,.878,.9]];
 skin(g,paint,profile.map(([z,w,y])=>[[-w*.914,.245,z],[-w,.426,z],[-w,y-.097,z],[-w*.9,y,z],[0,y+.035,z],[w*.9,y,z],[w,y-.097,z],[w,.426,z],[w*.914,.245,z]]));
 const canopyLines=[[-1.25,.915,.99],[van?-.88:-.55,.793,h-.035],[-.33,.795,h],[back-.4,.817,h-.018],[back,.916,1]];
 skin(g,materials.get(window)||new T.MeshLambertMaterial({color:window}),canopyLines.map(([z,w,y])=>[[-.94,.887,z],[-w,y,z],[0,y+.024,z],[w,y,z],[.94,.887,z]]));
 skin(g,paint,canopyLines.slice(1,4).map(([z,w,y])=>[[-w-.024,y-.034,z],[-w,y+.028,z],[0,y+.073,z],[w,y+.028,z],[w+.024,y-.034,z]]));
 box(color,0,(nose+.16)/2,-2.209,1.72,nose-.244,.085);
 box(color,0,.567,2.157,1.745,.659,.084);
 box(trim,0,nose-.309,-2.259,1.013,.297,.04);
 for(let i=0;i<5;i++)box(0x97989c,0,nose-.413+i*.052,-2.285,.926,.014,.015);
 box(trim,0,.298,0,1.916,.125,4.55);
 box(ivory,0,.507,2.211,.465,.19,.033);
 if(cab){box(0x25272b,0,h+.088,.13,.61,.052,.24);box(0xffedbe,0,h+.181,.13,.52,.136,.225)}
 for(const a of [-1,1]){
  for(let j=0;j<4;j++){
   const [z,w,y]=canopyLines[j],[zz,ww,yy]=canopyLines[j+1];
   const edge=box(color,a*(w+ww)/2,(y+yy)*.5,(z+zz)/2,.091,.082,hypot(zz-z,yy-y)+.07);
   edge.rotation.order='YXZ';edge.rotation.y=Math.atan2(a*(ww-w),zz-z);edge.rotation.x=-Math.atan2(yy-y,zz-z);
  }
  box(trim,a*.868,(h+.96)*.5,.24,.108,h-.928,.136).rotation.z=a*.18;
  if(suv||van){
   box(color,a*.875,(h+.93)*.5,1.22,.14,h-.93,van?.63:.13).rotation.z=a*.16;
   box(trim,a*.676,h+.078,.51,.069,.066,1.85);
  }
  box(trim,a*1.018,1.064,-.803,.254,.12,.175);
  box(ivory,a*.676,nose-.207,-2.263,.338,.12,.055);
  box(0xff372c,a*.688,.755,2.201,.329,.138,.053);
  box(0x22242b,a*.968,.473,0,.057,.088,2.28);
  for(const d of [-1,1]){
   part(g,round,trim,a*.978,.358,d*1.404,.733,.188,.733).rotation.z=PI/2;
   part(g,round,0xb9bdc0,a*1.08,.358,d*1.404,.484,.023,.484).rotation.z=PI/2;
   part(g,round,0x363c42,a*1.097,.358,d*1.404,.256,.024,.256).rotation.z=PI/2;
   box(0x9c9a94,a*.99,.811,d*.584,.043,.029,.197);
  }
 }
 combine(g);return g;
}
const traffic=[],walkers=[];
for(let i=0;i<9;i++){
 const type=[3,0,1,2,0,1,2,0,3][i];
 const color=[0x6b777e,0x732334,0xd6d2ca,0xf0ab27,0x315369,0x3a424b,0xe59b2f,0xbac2c5,ivory][i];
 const obj=type?townCar(color,type):coupe(color);
 obj.scale.set(.968,1,i%3?1:.968);
 const s=i%2?1:-1;obj.position.set((i===7?0:xs[i%3])-s*2.7,0,i===7?12:i===8?-48:-89+25*i);obj.rotation.y=s===1?PI:0;
 for(const a of [-1,1])halo(obj,beam,a*.658,type===1||type===3?.769:.607,-2.36,1.06,.59);
 shadow(obj,3.32,6.2);traffic.push({obj,s,lane:obj.position.x,speed:5+rand()*3});
}
for(let i=0;i<20;i++){
 const obj=person([0xf1aa3c,0x984977,ivory,0x698663,0x304654,0xaf4e38,0x6bb7b6][i%7],[0xa66f4b,0xda936c,0x754533,0xe3b489][i%4],i);
 obj.position.set([8.35,-6.94,-63.4,14.6,7.83][i%5],.13,-88+9.13*i);walkers.push({obj,s:i%2?1:-1});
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
// A Build 02 save may overlap a new table or lamp. Keep its heading
// and move to the closest open patch instead of stranding the car.
if(collision(save.x,save.z,1.68)){
 search:for(let r=.35;r<15;r+=.35)for(let j=0;j<24;j++){
  const x=save.x+cos(j*tau/24)*r,z=save.z+sin(j*tau/24)*r;
  if(!collision(x,z,1.68)){auto.position.set(x,0,z);break search}
 }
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
 camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.8?65:57;camera.updateProjectionMatrix();
 ratio=min(devicePixelRatio,save.quality==='High'?2:save.quality==='Eco'?1:1.55);
 renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);
 renderer.shadowMap.enabled=save.quality!=='Eco';
 wet.value=0;
 if(paused)renderer.render(scene,camera);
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
 ruby.opacity=brake?1:.66;
 tail.color.setHex(brake?0xffb486:0xff1939);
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
  // Sweep through a semicircle at each end instead of snapping lanes.
  if(t.turn!==undefined){
   const next=Math.min(PI,t.turn+dt*1.28);
   const x=t.lane+t.s*2.7*(1-cos(next)),z=t.s*(89+2.7*sin(next));
   if([p,auto.position].some(v=>hypot(v.x-x,v.z-z)<3.6&&hypot(v.x-x,v.z-z)<hypot(v.x-q.x,v.z-q.z)))continue;
   q.set(x,0,z);t.turn=next;t.obj.rotation.y=(t.s>0?PI:0)+next;
   if(next===PI){t.lane=x;t.s*=-1;t.turn=undefined}
   continue;
  }
  if(traffic.some(other=>other!==t&&other.s===t.s&&abs(other.obj.position.x-q.x)<.25&&(other.obj.position.z-q.z)*t.s>0&&(other.obj.position.z-q.z)*t.s<6.2))continue;
  // Ease around a stopped player if the oncoming lane has room.
  const dz=(auto.position.z-q.z)*t.s;
  const passing=t.lane+5.4*t.s;
  const obstacle=dz>-6&&dz<18&&abs(auto.position.x-t.lane)<2.38&&(!driving||abs(speed)<2);
  const clear=!traffic.some(u=>u!==t&&abs(u.obj.position.x-passing)<2.4&&abs(u.obj.position.z-q.z)<38);
  if(obstacle&&clear&&abs(q.z)<70)t.bypass=true;
  if(dz < -6||dz>22||abs(q.z)>81)t.bypass=false;
  const goal=t.bypass?passing:t.lane;
  const next=q.x+clamp(goal-q.x,-dt*3.65,dt*3.65);
  if(![p,auto.position].some(v=>abs(v.z-q.z)<4.5&&abs(v.x-next)<2.22)&&!traffic.some(u=>u!==t&&abs(u.obj.position.z-q.z)<5.2&&abs(u.obj.position.x-next)<2.22))q.x=next;
  t.obj.rotation.y=(t.s===1?PI:0)+t.s*clamp(goal-q.x,-.32,.32);
  if([p,auto.position].some(v=>abs(v.x-q.x)<2.55&&(v.z-q.z)*t.s>-1&&(v.z-q.z)*t.s<6.3))continue;
  q.z+=min(t.speed,3.5+max(0,89-abs(q.z))*.43)*t.s*dt;
  if(t.s*q.z>=89){q.z=t.s*89;t.turn=0;t.bypass=false}
 }
 for(const w of walkers){
  w.obj.visible=w.obj.position.distanceTo(p)<(save.quality==="Eco"?32:55);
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
 const height=driving?1.13:1.28;
 const dist=driving?(camera.aspect<.8?8.45+max(0,720-innerHeight)*.009:7.78):4.2;
 let arm=dist;
 for(let j=.45;j<dist;j+=.24){
  const x=p.x-j*s,z=p.z+j*c;
  if(walls.slice(0,12).some(([a,b,e,f])=>x>a-.5&&x<e+.5&&z>b-.5&&z<f+.5)){arm=max(.48,j-.32);break}
 }
 camera.position.set(p.x-s*arm,p.y+height+arm*(.294+tilt),p.z+c*arm);
 camera.lookAt(p.x+s*3,p.y+height+(camera.aspect<.8?.43:.72),p.z-c*3);
 sky.position.copy(camera.position);
 // Pull the lamp glow toward the eye just beyond its glass enclosure.
 for(const lamp of bulbs){
  const x=camera.position.x-6.86,z=camera.position.z-lamp.userData.z;
  const pull=.31/max(.31,hypot(x,z));
  lamp.position.x=6.86+x*pull;lamp.position.z=lamp.userData.z+z*pull;
  lamp.visible=hypot(x,z)<60;
 }
 sun.target.position.copy(p);sun.position.set(p.x+27,31,p.z-69);
}
// The high preset spreads a rolling reflection probe across frames. Keep
// the existing capture on slower phones and while the car is parked.
const probe=new T.CubeCamera(.3,460,envTarget);
let faceIndex=0,lastFace=0;
function capture(){
 probe.position.copy(auto.position);probe.position.y+=1.6;
 const shadows=renderer.shadowMap.enabled;
 renderer.shadowMap.enabled=false;auto.visible=false;
 sky.position.copy(probe.position);
 probe.update(renderer,scene);
 auto.visible=true;renderer.shadowMap.enabled=shadows;
}
function polish(now){
 if(save.quality!=='High'||now-lastFace<58)return;
 if(!faceIndex){
  if(probe.position.distanceToSquared(auto.position)<20)return;
  probe.position.copy(auto.position);probe.position.y+=1.6;
  probe.updateMatrixWorld();
 }
 const shadows=renderer.shadowMap.enabled;
 renderer.shadowMap.enabled=false;auto.visible=false;
 renderer.setRenderTarget(envTarget,faceIndex);
 renderer.render(scene,probe.children[faceIndex]);
 renderer.setRenderTarget(null);
 auto.visible=true;renderer.shadowMap.enabled=shadows;
 faceIndex=(faceIndex+1)%6;lastFace=now;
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
  update(dt);polish(now);reflectRoad(now);renderer.render(scene,camera);
  if(now-lastSave>4500){lastSave=now;persist()}
  if(save.quality==='Auto'&&started&&++frames>=90){
   if(sampled&&now-sampled>3550&&ratio>.86){ratio=max(.85,ratio-.24);renderer.setPixelRatio(ratio)}
   frames=0;sampled=now;
  }
 }
 requestAnimationFrame(frame);
}
if(!storage)toast('Saves unavailable in this browser',5);
loading.onLoad=()=>{capture();frame(performance.now());$('load').hidden=true};
