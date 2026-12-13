import * as T from '../aldenmere3d/lib/three.module.min.js';

// The three aligned views in walker.webp share a height scale. Author
// anatomical cross sections in that space and convert to metres at bind.
const scale=1.83/1205;
const point=(x,y,z)=>new T.Vector3(x*scale,(1222-y)*scale,z*scale);
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const geometries=new Map();
function sculpt(detail){
 if(geometries.has(detail))return geometries.get(detail);
 const xyz=[],uv=[],side=[],ids=[],weights=[],indices=[],dye=[];
 // Rows specify height, lateral offset, half width, anterior and posterior
 // limits. Duplicate the side seam so front and rear projections stay distinct.
 function surface(rows,bind,region,segments=detail,feature=null){
  for(const back of [false,true]){
   let prev;
   for(const row of rows){
    const [y,ox,w,f,b]=row;
    const first=xyz.length/3;
    for(let j=0;j<=segments;j++){
     const a=Math.PI*(j/segments-.5)+(back?Math.PI:0);
     const u=Math.sin(a),v=Math.cos(a);
     let x=ox+w*u,z=(b+f)/2-(b-f)*v/2;
     if(feature)z+=feature(y,u,v);
     xyz.push(...point(x,y,z).toArray());
     const [bone1,bone2,mix]=bind(y);
     ids.push(bone1,bone2,0,0);weights.push(1-mix,mix,0,0);
     const [front,rear,profile,k,blend,ty=y,py=y]=region(y,u,v,x,z);
     uv.push((back?rear:front)/1254,1-ty/1254);
     side.push(profile/1254,1-py/1254,blend);
     dye.push(k);
     if(j&&prev!==undefined){
      const i=first+j,l=prev+j;
      indices.push(l-1,l,i,l-1,i,i-1);
     }
    }
    prev=first;
   }
  }
 }
 const fixed=i=>()=>[i,i,0];
 const body=y=>[0,1,smooth((876-y)/245)];
 const neck=y=>[1,2,smooth((212-y)/55)];
 const wrap=(v,k=.55)=>smooth((k-Math.abs(v))/k);
 // Collar, rib cage, waist, relaxed shirt hem
 surface([[168,0,39,-42,40],[182,0,55,-48,51],[201,0,94,-53,65],[221,0,127,-61,73],[239,0,144,-68,81],[272,0,143,-83,90],[302,0,129,-93,94],[348,0,115,-96,94],[398,0,108,-99,92],[450,0,107,-101,89],[508,0,111,-103,92],[542,0,115,-104,89],[572,0,116,-106,94],[592,0,120,-109,90],[600,0,118,-107,88],[603,0,103,-92,78],[603,0,1,-1,1]],body,
 (y,u,v,x,z)=>[242-x*.96,1016+x*.96,630+z*.91,1,wrap(v,.38)*.42,Math.min(595,y)]);
 surface([[113,0,38,-26,30],[155,0,42,-40,34],[181,0,42,-38,42],[208,0,42,-55,47],[222,0,28,-54,39]],neck,
 (y,u,v,x,z)=>[242-x*.87,1014+x*.87,627+z*.75,0,wrap(v),Math.min(y,202)]);
 // Jaw, brow, nose bridge and cranium.
 surface([[17,0,1,-11,-9],[20,0,23,-38,17],[28,0,36,-53,35],[42,0,46,-65,46],[57,0,50,-71,56],[70,0,50,-74,59],[80,0,49,-75,59],[87,0,48,-72,57],[97,0,48,-74,52],[106,0,47,-75,48],[112,0,46,-76,44],[120,0,44,-77,39],[128,0,42,-80,34],[142,0,40,-79,25],[151,0,33,-78,5],[160,0,22,-75,-19],[165,0,11,-72,-42],[166,0,1,-60,-58]],fixed(2),
 (y,u,v,x,z)=>[242-x*.966,1014+x*.96,630+z*.96,0,wrap(v,.72),Math.max(y,23),Math.max(y,21)],
 detail+6,(y,u,v)=>v>0?-16*Math.exp(-((y-109)**2)/172-u*u*31):0);
 for(const s of [-1,1]){
  surface([[91,s*46,2,-8,1],[96,s*49,6,-14,5],[105,s*50,6,-13,6],[118,s*47,5,-11,3],[124,s*45,1,-6,0]],fixed(2),
   (y,u,v,x,z)=>[242-x*.98,1014+x*.98,628+z,0,.88],6);
  const hip=s===1?3:6,arm=s===1?9:12;
  const leg=y=>y<750?[0,hip,smooth((y-586)/94)]:y<1030?[hip,hip+1,smooth((y-782)/105)]:[hip+1,hip+2,smooth((y-1098)/61)];
  surface([[542,s*51,52,-69,55],[591,s*55,62,-88,76],[636,s*58,63,-85,77],[666,s*62,62,-82,67],[710,s*69,56,-74,54],[774,s*74,49,-65,49],[812,s*77,44,-60,40],[834,s*77,42,-57,34],[851,s*78,43,-51,33],[870,s*80,40,-46,38],[901,s*84,42,-35,53],[943,s*87,41,-27,62],[999,s*90,39,-20,65],[1070,s*93,34,-19,58],[1101,s*94,36,-22,61],[1118,s*94,33,-19,55],[1136,s*94,32,-24,59],[1149,s*94,27,-20,54]],leg,
   (y,u,v,x,z)=>[241-s*(Math.abs(x)*.94+2),1015+s*Math.abs(x)*.95,632+z*.86,2,wrap(v,.62),Math.max(607,Math.min(y,1133)),Math.max(611,y)]);
  surface([[1127,s*94,23,-8,46],[1148,s*94,31,-30,59],[1163,s*95,34,-52,62],[1178,s*99,36,-86,65],[1190,s*101,37,-109,66],[1199,s*102,37,-117,66],[1207,s*102,38,-118,67],[1216,s*102,37,-116,65],[1221,s*102,35,-108,63],[1222,s*102,1,-26,-22]],fixed(hip+2),
   (y,u,v,x,z)=>[240-s*(114+(Math.abs(x)-102)*.76),1017+s*(101+(Math.abs(x)-102)*.76),630+z*.96,0,wrap(v,.83),Math.min(1214,Math.max(1154,y)),Math.min(1216,Math.max(y,1167))]);
  const sleeve=y=>y<379?[1,arm,smooth((y-209)/80)]:y<535?[arm,arm+1,smooth((y-395)/82)]:[arm+1,arm+2,smooth((y-573)/53)];
  surface([[222,s*113,10,-22,16],[239,s*124,22,-38,35],[264,s*127,34,-41,43],[301,s*132,37,-43,44],[338,s*139,37,-42,43],[360,s*144,38,-44,42],[370,s*144,37,-42,41],[371,s*144,28,-32,31]],sleeve,
   (y,u,v,x,z)=>[242-x*.97,1016+x*.97,657+z*.85,1,wrap(v),Math.min(y,353),Math.min(y,350)]);
  surface([[346,s*139,28,-30,31],[389,s*145,31,-30,40],[418,s*150,28,-26,43],[442,s*154,30,-29,46],[469,s*158,32,-35,41],[515,s*166,27,-43,26],[568,s*174,19,-49,7],[601,s*177,17,-51,-4],[623,s*175,18,-60,-7],[650,s*175,16,-65,-11],[661,s*174,13,-61,-14]],sleeve,
   (y,u,v,x,z)=>[240-x*.97,1016+x*.97,632+z*.9,0,y>610?.98:wrap(v,.8),Math.max(389,y),Math.max(387,y)]);
  for(let j=0;j<5;j++){
   const z=-57+j*11,len=[37,55,61,54,43][j],x=s*(j===0?159:174);
   surface([[630,x,6,z-6,z+6],[652,x,7,z-7,z+7],[649+len*.6,x-s*4,6,z-6,z+6],[649+len,x-s*13,4,z-4,z+4],[652+len,x-s*13,1,z-1,z+1]],fixed(arm+2),
    (y,u,v,x,z)=>[240-x,1016+x,609+z*.4,0,.996,Math.min(y,651),Math.min(y,650)],5);
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,a,n] of [['position',xyz,3],['uv',uv,2],['profile',side,3],['dye',dye,1],['skinWeight',weights,4]])g.setAttribute(name,new T.Float32BufferAttribute(a,n));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));g.setIndex(indices);g.computeVertexNormals();
 geometries.set(detail,g);return g;
}
export function people(Tex,scene,shadow){
 Tex.anisotropy=4;
 const paints=new Map();
 function material(style){
  const key=(style+1)%6;
  if(paints.has(key))return paints.get(key);
  const m=new T.MeshLambertMaterial({map:Tex,side:T.DoubleSide});
  m.onBeforeCompile=s=>{
   s.uniforms.shirt={value:new T.Color(...[[1,1,1],[1.8,.57,.42],[1.65,1.25,1],[.48,.65,.96],[.72,.93,.48],[1.7,.94,.42]][key])};
   s.uniforms.pants={value:new T.Color(...[[1,1,1],[.5,.49,.44],[.8,.88,.78],[2.1,1.62,1.24],[.5,.57,.6],[1,.94,.84]][key])};
   s.vertexShader='attribute vec3 profile;attribute float dye;varying vec4 detailUV;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n detailUV=vec4(profile,dye);');
   s.fragmentShader='uniform vec3 shirt,pants;varying vec4 detailUV;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 cloth=mix(texture2D(map,vMapUv).rgb,texture2D(map,detailUV.xy).rgb,detailUV.z);
    if(detailUV.w>.5&&detailUV.w<1.5){
     cloth=mix(cloth,vec3(dot(cloth,vec3(.3,.5,.2))),.35)*shirt;
    }else if(detailUV.w>1.5)cloth*=pants;
    diffuseColor.rgb*=cloth*1.24;
   `);
  };
  paints.set(key,m);return m;
 }
 const accessories=new Map();
 function accessory(parent,color,shape,x,y,z,w,h,d){
  const key=color+shape;
  if(!accessories.has(key))accessories.set(key,[
   shape==='disc'?new T.CylinderGeometry(.5,.5,1,16):new T.SphereGeometry(.5,12,8),
   new T.MeshLambertMaterial({color})
  ]);
  const o=new T.Mesh(...accessories.get(key));parent.add(o);
  o.position.set(x,y,z);o.scale.set(w,h,d);
 }
 return function person(style=-1){
  const group=new T.Group(),bones=[],origins=[];
  scene.add(group);shadow(group,.79,.61);
  const avatar=new T.SkinnedMesh(sculpt(style<0?16:8),material(style));
  group.add(avatar);avatar.castShadow=true;avatar.receiveShadow=true;avatar.frustumCulled=false;
  function joint(parent,x,y,z){
   const b=new T.Bone(),p=point(x,y,z);
   b.position.copy(p);if(parent>=0)b.position.sub(origins[parent]);
   (bones[parent]||avatar).add(b);bones.push(b);origins.push(p);return b;
  }
  const hips=joint(-1,0,622,0),spine=joint(0,0,504,0),head=joint(1,0,177,0);
  for(const s of [1,-1]){
   const n=bones.length;
   joint(0,s*62,632,0);joint(n,s*77,835,-9);joint(n+1,s*94,1134,17);
  }
  for(const s of [1,-1]){
   const n=bones.length;
   joint(1,s*132,260,0);joint(n,s*154,438,10);joint(n+1,s*176,600,-27);
  }
  avatar.bind(new T.Skeleton(bones));
  // Attach accessories to the same rig so they follow the pose.
  if(style>=0){
   if(style%5===0){
    accessory(head,0xc69a59,'disc',0,.192,-.012,.374,.015,.346);
    accessory(head,0xe0bc7d,'disc',0,.222,-.012,.183,.079,.192);
    accessory(head,0x493931,'disc',0,.209,-.012,.187,.022,.195);
   }else if(style%5===1){
    accessory(head,0x343543,'oval',0,.207,-.012,.185,.11,.221);
    accessory(head,0x343543,'oval',0,.177,-.137,.171,.017,.167);
   }else if(style%5===2){
    accessory(spine,0x46312b,'oval',0,.112,.132,.281,.416,.169);
    for(const s of [-1,1])accessory(spine,0x46312b,'oval',.137*s,.219,-.088,.041,.323,.084);
   }
  }
  if(style>=0)group.scale.set(.86+(style%4)*.055,.91+.022*(style%6),.97);
  const rest=hips.position.clone();
  let cycle=0;
  // A planted foot moves backwards in local space at ground speed.
  // The swing foot clears the ground before the next heel strike.
  group.userData.walk=(distance,speed,dt,time)=>{
   const run=smooth((speed-1.65)/3.25);
   const active=smooth(speed/.7);
   const length=1.02+.25*Math.min(2,speed)+1.9*run;
   cycle=(cycle+distance/length)%1;
   const stride=cycle*2*Math.PI;
   const idle=Math.sin(time*1.8+style)*(1-active);
   const sway=Math.sin(stride)*active;
   hips.position.copy(rest);
   hips.position.x=.022*sway+.007*idle;
   hips.rotation.y=-.095*Math.cos(stride)*active;
   hips.rotation.z=.022*(1-active)+.033*sway;
   spine.rotation.set(-.044-.16*run+.011*idle,-hips.rotation.y*2.1,-hips.rotation.z*.75);
   head.rotation.set(.041+.14*run,hips.rotation.y+.07*idle,0);
   const duty=.54-.30*run;
   const reach=length*duty*.5*active;
   const step=Math.min((cycle*2)%1,1);
   const bounce=.5+.5*Math.cos((step-.52)*2*Math.PI);
   const drop=.751-active*(.058+.046*run)+(.033+.024*run)*bounce*active;
   hips.position.y=.132+drop;
   for(const s of [1,-1]){
    const i=s>0?3:6,a=i+6;
    const u=(cycle+(s>0?0:.5))%1;
    const swing=clamp((u-duty)/(1-duty));
    const lift=Math.sin(swing*Math.PI);
    const forward=reach*(u<duty?1-2*u/duty:2*smooth(swing)-1);
    const down=drop-lift*active*(.13+.21*run);
    // Two-link solution using the actual thigh and shin bind lengths.
    const upper=.309,lower=.455;
    const span=Math.max(.15,Math.min(.763,Math.hypot(forward,down)));
    const knee=Math.acos(Math.max(-1,Math.min(1,(span*span-upper*upper-lower*lower)/(2*upper*lower))));
    const hip=Math.atan2(forward,down)+Math.atan2(lower*Math.sin(knee),upper+lower*Math.cos(knee));
    bones[i].rotation.x=hip-.043;
    bones[i+1].rotation.x=.13-knee;
    bones[i+2].rotation.x=knee-hip-.087-.36*lift*active;
    bones[a].rotation.x=-.12-.65*forward-.23*run-.13*s*active*Math.cos(stride);
    bones[a].rotation.z=-s*(.029-.07*active);
    bones[a+1].rotation.x=.18+.23*active+.64*run;
    bones[a+2].rotation.x=-.07;
   }
  };
  group.userData.walk(0,0,0,0);return group;
 };
}
