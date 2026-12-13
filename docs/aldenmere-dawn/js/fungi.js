import * as T from 'three';

// One shared atlas and a handful of reusable silhouettes for the whole zone.
const clusters=new Map(), skins=new WeakMap();
let atlas, material;
function seeded(n){
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
function paint(){
  if(atlas)return atlas;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d'),rand=seeded(421);
  function dot(x,y,w,h,rotation,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,rotation,0,Math.PI*2);c.fill();
  }
  for(let tile=0;tile<4;tile++){
    c.save();c.translate((tile%2)*512+256,Math.floor(tile/2)*512+256);
    c.beginPath();c.rect(-256,-256,512,512);c.clip();
    const g=c.createRadialGradient(0,0,0,0,0,234);
    const colors=[
      ['#ff9947','#d8481c','#982123','#d65022','#ffba68'],
      ['#78dcbc','#29877e','#164458','#1a7376','#9cffe2'],
      ['#5b3023','#98634a','#d09969','#ebc48d','#fff1c2']
    ][tile];
    if(colors)colors.forEach((col,i)=>g.addColorStop([0,.4,.78,.94,1][i],col));
    c.fillStyle=colors?g:'#f4d9a7';c.fillRect(-256,-256,512,512);
    if(tile===3){
      for(let i=0;i<900;i++){
        const x=rand()*512-256;
        c.strokeStyle=rand()<.5?'#77443524':'#fffddd55';c.lineWidth=.5+rand()*3;
        c.beginPath();c.moveTo(x,-256);c.bezierCurveTo(x+16,-60,x-18,60,x+8,256);c.stroke();
      }
    }else{
      const count=tile===2?104:440;
      for(let i=0;i<count;i++){
        const a=i*6.283185/count;
        c.save();c.rotate(a);
        c.beginPath();c.moveTo(tile===2?24:rand()*170,0);
        c.quadraticCurveTo(160,rand()*8,239,0);
        c.lineWidth=tile===2?3:rand()*2;
        c.strokeStyle=tile===2?'#633425b0':'#ffe19830';c.stroke();
        c.translate(0,2);c.strokeStyle=tile===2?'#fff1bbba':'#4a142220';c.stroke();
        c.restore();
      }
    }
    for(let i=0;i<1800;i++){
      c.fillStyle=rand()<.5?'#30140522':'#fff4da26';
      c.fillRect(rand()*512-256,rand()*512-256,rand()*3,rand()*3);
    }
    if(tile<2){
      const placed=[];
      for(let i=0;i<145;i++){
        const a=rand()*6.283,r=Math.sqrt(rand())*218,x=r*Math.cos(a),y=r*Math.sin(a);
        const w=2+rand()**2*(tile?10:15),h=w*(1-.57*r/220);
        if(placed.some(([px,py,pw])=>Math.hypot(x-px,y-py)<pw+w+6))continue;
        placed.push([x,y,w]);
        dot(x,y+2,w*1.12,h*1.14,a+1.57,'#36132272');
        dot(x,y,w,h,a+1.57,tile?'#6ecfc9':'#ecc096');
        dot(x-1,y-1,w*.82,h*.78,a+1.57,tile?'#baffdc':'#fff3cf');
      }
    }
    c.restore();
  }
  c.fillStyle='white';c.fillRect(968,968,56,56);
  atlas=new T.CanvasTexture(canvas);atlas.flipY=false;atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  return atlas;
}

// Ring profiles are specified from bottom to top, in local model units.
export function mushroomGrove(x,z){
  const key=Math.abs(Math.round(x*71+z*137))%7;
  if(clusters.has(key))return clusters.get(key).clone();
  const rand=seeded(6603+key*171),points=[],uv=[],colors=[],indices=[];
  function vertex(x,y,z,u,v,col){
    points.push(x,y,z);uv.push(u,v);colors.push(...new T.Color(col).toArray());
  }
  const offset=rand()*6.28;
  function fruit(cx,cz,scale,wide,lean,segments){
    const phase=rand()*6.28,tilt=rand()*.27-.135;
    const red=[0xfff5dc,0xffba91,0xffc58a,0xff9c86][(rand()*4)|0];
    function rings(profile,kind){
      const start=points.length/3;
      profile.forEach(([radius,h,tint],j)=>{
        for(let i=0;i<=segments;i++){
          const a=6.28318530718*i/segments,ca=Math.cos(a),sa=Math.sin(a);
          const ripple=.052*Math.sin(3*a+phase)+.032*Math.cos(5*a+phase);
          const r=radius*(1+ripple)*(kind?wide:1);
          const bend=lean*(1-Math.cos(Math.min(1,h/2.22)*1.571));
          const y=h+(kind?r*(tilt*ca+.058*Math.sin(4*a+phase)+.024*Math.sin(7*a)):0);
          const u=kind?.25+.222*radius*ca:.507+.415*i/segments;
          const v=kind?(kind===1 ? .25 : .75)+.222*radius*sa:.525+.41*Math.min(1,h/2.35);
          vertex(cx+scale*(bend+ca*r),scale*y,cz+scale*sa*r,u,v,tint);
          if(j&&i){
            const b=start+j*(segments+1)+i;
            indices.push(b-segments-2,b-1,b,b-segments-2,b,b-segments-1);
          }
        }
      });
    }
    rings([[.45,-.03,0x524122],[.4,.19,0x96855b],[.295,.64,0xc9be98],[.211,1.32,0xfffbee],
           [.22,1.83,0xfff7e2],[.31,2.25,0x916755]],0);
    rings([[.19,1.67,0xc09069],[.398,1.58,0xe9d2a9],[.29,1.78,0xffefd8],[.202,1.86,0xfad59e]],0);
    rings([[.09,2.28,0x986546],[.48,2.25,0xd5b490],[.82,2.19,0xffebcf],[1,2.23,0xffebcf]],2);
    rings([[1,2.23,0xffc28c],[1.015,2.3,red],[.97,2.46,red],[.85,2.68,red],[.68,2.86,red],
           [.46,3.0,red],[.22,3.08,red],[0,3.1,red]],1);
  }
  fruit(0,0,1.05+rand()*.17,1.02+rand()*.24,rand()*.58-.29,32);
  for(let i=0;i<5;i++){
    const a=offset+i*2.4,d=i<2?1.28+rand()*.19:.61+rand()*.53;
    fruit(Math.cos(a)*d,Math.sin(a)*d,i<2?.38+rand()*.26:.105+rand()*.15,1.12+rand()*.37,.22*Math.cos(a),i<2?20:12);
  }
  // Small ground cover at the base softens the transition into the soil.
  for(let i=0;i<96;i++){
    const a=rand()*6.28,r=.25+rand()*1.18,b=rand()*6.28,h=.13+rand()*.39;
    const first=points.length/3;
    for(const [w,t,col] of [[0,0,0x283620],[-.083,.48,0x456525],[0,.6,0x779538],[.083,.48,0x567632],[0,1,0xb3bb4c]]){
      vertex(Math.cos(a)*r+w*Math.cos(b)+t*.33*Math.sin(b),h*t,Math.sin(a)*r+w*Math.sin(b)-t*.33*Math.cos(b),.973,.973,col);
    }
    indices.push(first,first+1,first+2,first,first+2,first+3,first+1,first+4,first+2,first+2,first+4,first+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  material??=new T.MeshStandardMaterial({map:paint(),vertexColors:true,roughness:.8,side:T.DoubleSide});
  const mesh=new T.Mesh(g,material);mesh.castShadow=mesh.receiveShadow=true;
  clusters.set(key,mesh);return mesh.clone();
}

// Project onto the cap in the model's rest pose. All skinning attributes and
// animation clips remain on the original rig, including the death animation.
export function dressFungus(mesh){
  if(mesh.geometry.attributes.position.count<3 || !mesh.material.map)return;
  const original=mesh.geometry;
  original.computeBoundingBox();
  if(original.boundingBox.max.y<3.5)return;
  if(!skins.has(original)){
    const g=original.index?original.toNonIndexed():original.clone();
    const pos=g.attributes.position,uv=g.attributes.uv;
    const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=1024;
    const ctx=sheet.getContext('2d');
    ctx.drawImage(mesh.material.map.image,0,0,512,512);
    ctx.drawImage(paint().image,512,0,512,512,512,0,512,512);
    ctx.drawImage(paint().image,0,512,1024,512,0,512,1024,512);
    for(let i=0;i<pos.count;i+=3){
      const top=Math.min(pos.getY(i),pos.getY(i+1),pos.getY(i+2))>2.64;
      const underside=!top && Math.min(pos.getY(i),pos.getY(i+1),pos.getY(i+2))>2.51;
      for(let j=i;j<i+3;j++){
        const x=pos.getX(j),z=pos.getZ(j)-.15;
        if(top||underside)uv.setXY(j,(top ? .75 : .25)+x*.222,(top ? .25 : .75)+z*.222);
        else if(Math.abs(uv.getX(j)-.078)<.002){
          // Fibres on the stalk and limbs. Preserve the face and jewel palette.
          uv.setXY(j,.714+.08*x+.024*z,.92-pos.getY(j)*.147);
        }else uv.setXY(j,uv.getX(j)*.5,uv.getY(j)*.5);
        if(pos.getY(j)>2.64){
          pos.setY(j,pos.getY(j)+.054*Math.sin(Math.atan2(z,x)*5)*Math.hypot(x,z));
        }
      }
    }
    const map=new T.CanvasTexture(sheet);map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    skins.set(original,{g,map});
  }
  const {g,map}=skins.get(original);
  mesh.geometry=g;mesh.material=mesh.material.clone();mesh.material.map=map;
}
