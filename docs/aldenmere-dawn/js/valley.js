import * as T from 'three';
import { mergeGeometries } from '../../aldenmere3d/lib/utils/BufferGeometryUtils.js';

const textures = [0,1,2,3].map(i=>{
  const tex=new T.TextureLoader().load(new URL('../art/tile'+i+'.webp',import.meta.url).href);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
  tex.anisotropy=4;
  return tex;
});

// Blend road and meadow from the painted zone map. Keep the zone tint in snow and caves.
export function ground(mat,grassland){
  const prev=mat.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
    prev(shader);
    shader.uniforms.turf={value:textures[0]};
    shader.uniforms.trail={value:textures[1]};
    shader.fragmentShader='uniform sampler2D turf, trail;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 pGround=vWP.xz;
      float variation=fbm(vWP*.73);
      vec2 bend=vec2(variation-.5,vn(vWP*1.3)-.5)*.19;
      vec3 soil=texture2D(trail,pGround*.34+bend).rgb;
      vec3 grass=texture2D(turf,pGround*.435+bend).rgb;
      float meadowMask=smoothstep(-.015,.056,diffuseColor.g-diffuseColor.r+(soil.r-.3)*.065);
      vec3 surface=mix(soil*vec3(.93,1.08,1.27),grass*vec3(.83,1.03,1.44),meadowMask);
      float foliageShade=smoothstep(.28,.68,fbm(vec3(pGround*1.7,4.3)));
      float detailShade=mix(.32,1.32,foliageShade);
      diffuseColor.rgb *= .47+1.45*dot(surface,vec3(.34,.5,.16));
      diffuseColor.rgb=mix(diffuseColor.rgb,surface,${grassland?'.62':'.0'})*detailShade;
      diffuseColor.rgb*=mix(vec3(.65,.8,.96),vec3(1.25,1.1,.81),variation);
    `);
  };
  mat.customProgramCacheKey=()=> 'valley'+grassland;
}

export function finish(mat){
  const stone=/^(stone|stone2|cobble|cobble2)$/.test(mat.name);
  if(!stone&&!/^(wood|timber|bark|door)$/.test(mat.name))return;
  const prev=mat.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
    prev(shader);
    shader.uniforms.masonry={value:textures[stone?2:3]};
    shader.fragmentShader='uniform sampler2D masonry;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 axis=abs(normalize(cross(dFdx(vWP),dFdy(vWP))));
      vec3 uvw=vWP*${stone?'.49':'.84'};
      vec3 stoneFace=mix(texture2D(masonry,uvw.xy).rgb,texture2D(masonry,uvw.zy).rgb,smoothstep(.3,.85,axis.x));
      stoneFace=mix(stoneFace,texture2D(masonry,uvw.xz).rgb,smoothstep(.55,.94,axis.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,stoneFace,.87);
      diffuseColor.rgb*=mix(vec3(.48,.52,.39),vec3(1.),smoothstep(.0,.55,vWP.y));
    `);
  };
  mat.customProgramCacheKey=()=> 'finish'+mat.name;
}

// A single instanced draw per plant palette, with an irregular perimeter around the town.
export function borders(group,x,z,r,random,zone){
  const petal=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide});
  const shapes=[];
  function tint(g,c){
    const rgb=[],color=new T.Color(c);
    if(g.index)g=g.toNonIndexed();
    for(let i=0;i<g.attributes.position.count;i++)rgb.push(...color.toArray());
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));shapes.push(g);
  }
  for(let i=0;i<19;i++){
    const a=i*2.4,h=.12+random()*.28;
    const blade=new T.PlaneGeometry(.045,h,1,2),p=blade.attributes.position;
    for(let j=0;j<p.count;j++){
      const t=p.getY(j)/h+.5;
      p.setXYZ(j,p.getX(j)*(1-t*t),t*h,t*t*h*.57);
    }
    blade.rotateY(a).translate(Math.cos(a)*.13,0,Math.sin(a)*.13);
    blade.computeVertexNormals();tint(blade,i%2?0x689331:0x42622a);
  }
  for(let i=0;i<5;i++){
    const a=i*2.4,dx=Math.sin(a)*.16,dz=Math.cos(a)*.16,h=.23+random()*.22;
    tint(new T.CylinderGeometry(.006,.009,h,4).translate(dx,h/2,dz),0x74893d);
    for(let n=0;n<4;n++)
      tint(new T.IcosahedronGeometry(.038-n*.005,0).scale(1,1.32,1).translate(dx,h+n*.049,dz),[0x5820a0,0x7433c8,0x9c57ee,0xd3acff][n]);
  }
  const g=mergeGeometries(shapes),m=new T.InstancedMesh(g,petal,180);
  const proxy=new T.Object3D();let k=0;
  for(let i=0;i<110;i++){
    const a=random()*6.28,d=r+.16+random()**2*5,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
    const tile=Math.floor(pz)*zone.W+Math.floor(px);
    if(zone.road[tile]||zone.obs[tile])continue;
    for(let j=0;j<3&&k<180;j++){
      proxy.position.set(px+random()*.46,0,pz+random()*.46);
      proxy.rotation.y=random()*6.28;
      proxy.scale.setScalar(.37+random()*.64);proxy.updateMatrix();m.setMatrixAt(k++,proxy.matrix);
    }
  }
  m.count=k;m.receiveShadow=true;group.add(m);
  group.userData.disposeBed=()=>{m.dispose();g.dispose();petal.dispose()};
}

export function hearth(parent,x,z,size){
  const group=new T.Group();group.position.set(x,.03,z);group.scale.setScalar(size/.7);
  parent.add(group);
  const rock=new T.DodecahedronGeometry(.115),wood=new T.CylinderGeometry(.055,.067,.76,7);
  const grey=new T.MeshStandardMaterial({color:0x8a7768}),bark=new T.MeshStandardMaterial({color:0x432112});
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,m=new T.Mesh(rock,grey);
    m.position.set(.399*Math.cos(a),.065,.399*Math.sin(a));m.rotation.y=a;m.receiveShadow=true;group.add(m);
  }
  for(let i=0;i<5;i++){
    const m=new T.Mesh(wood,bark);m.rotation.order='YXZ';m.rotation.set(1.25,i*2.39,0);m.position.y=.14+i*.027;group.add(m);
  }
  const flame=new T.PlaneGeometry(1.02,1.34);
  const fx=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.NormalBlending,
    uniforms:{clock:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float clock;
    void main(){
      float h=v.y;
      float x=(v.x-.5)*2.+.11*sin(h*11.-clock*6.)*h+.12*sin(h*4.+clock*3.)*h;
      float s=sin(x*21.+clock*4.+sin(h*16.-clock*8.)*1.2);
      float heat=1.-abs(x)*1.48-h*1.32+.13*s+.065*sin(clock*9.+h*27.);
      vec3 color=mix(vec3(1.,.09,.004),vec3(1.,.8,.19),smoothstep(.05,.52,heat));
      float a=smoothstep(-.06,.11,heat)*smoothstep(.0,.11,h)*(1.-smoothstep(.77,.97,h));
      gl_FragColor=vec4(color,a);
    }`
  });
  const fire=new T.Mesh(flame,fx);fire.position.y=.77;group.add(fire);
  group.userData.cleanup=()=>[flame,fx,grey,bark,rock,wood].forEach(o=>o.dispose());
  return (now,yaw)=>{fx.uniforms.clock.value=now*.001;fire.rotation.y=yaw};
}

// Preserve texture detail while grading the cloth and plate separately.
export function tailor(body,key){
  body.traverse(o=>{
    if(!o.isMesh || !o.material.map || !o.isSkinnedMesh)return;
    const m=o.material=o.material.clone();
    m.metalness=Math.min(.45,m.metalness);
    m.roughness=Math.max(.42,m.roughness);
    m.customProgramCacheKey=()=>key;
    m.onBeforeCompile=shader=>{
      const grade=key==='hero_cleric'?
        'if(c.r>c.g*1.55 && c.g<c.r*.5) c=mix(vec3(.12,.09,.046),vec3(.99,.89,.66),sqrt(c.r));':
        key==='hero_ranger'?'if(c.g>c.b*1.3 && c.r<c.g*1.52)c*=vec3(.65,1.5,.89);':
        key==='hero_warrior'?'c=mix(c,vec3(.75,.84,1.)*sqrt(max(c.r,.008)),.41);':'';
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n{vec3 c=diffuseColor.rgb;'+grade+'diffuseColor.rgb=c;}');
    };
  });
}
