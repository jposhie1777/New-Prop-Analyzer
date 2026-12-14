// Offline Canvas2D texture baker. Run with tools/bake.cjs from Emberfall's directory.
// The alpha mask is never changed. Derive relief from luminance and sample the
// upper-left silhouette to simulate sunlight on the side facing the sky.
function light(ctx,key) {
  const {width:w,height:h}=ctx.canvas;
  const image=ctx.getImageData(0,0,w,h), p=image.data;
  const ground=key.startsWith('g:'), actor=/^[uh]:/.test(key);
  const family=actor ? (key[0]==='h'?key.split(':')[1]:UNITS[key.slice(2)].f) : '';
  const rim=({grave:[88,230,249],sylvan:[191,252,155],iron:[255,152,79],
    dwarf:[178,221,255],drake:[255,115,47],dune:[255,207,108]})[family] || [255,222,149];
  const tint=({grass:[29,86,74],dirt:[118,72,52],waste:[158,86,55],dead:[64,59,93],
    sand:[236,174,95],snow:[157,206,234],road:[178,131,88],water:[8,118,155]})[key.slice(2)];
  const l=new Float32Array(w*h);
  for(let i=0;i<l.length;i++) l[i]=p[i*4]*.27+p[i*4+1]*.6+p[i*4+2]*.13;
  const d=Math.max(1,Math.round(w/160));
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const i=y*w+x,j=i*4;
    if(!p[j+3])continue;
    const lum=l[i], up=((y+h-d)%h)*w+(x+w-d)%w, down=((y+d)%h)*w+(x+d)%w;
    if(ground){
      // Wrap every sample and wave at tile boundaries to avoid seams.
      const u=2*Math.PI*x/w,v=2*Math.PI*y/h;
      const cloud=9*Math.sin(u+2*v+Math.sin(3*u))+5*Math.cos(4*u-v+Math.sin(2*v));
      const relief=Math.max(-10,Math.min(10,(l[down]-l[up])*.14));
      for(let c=0;c<3;c++)p[j+c]=p[j+c]*.69+lum*.13+tint[c]*.18+cloud+relief;
    }else{
      const edge=x<d||y<d?1:1-p[up*4+3]/255;
      const bevel=edge?0:Math.max(-12,Math.min(12,(l[down]-l[up])*.085));
      const sky=1-.65*y/h-.35*x/w;
      const warmth=Math.max(0,sky-.4), shade=(1-lum/255)*(1-sky);
      const gain=.88+.22*sky;
      for(let c=0;c<3;c++){
        const col=p[j+c], base=(col-95)*1.06+95;
        const glow=(rim[c]-col*.65)*(.5*edge*sky+.14*warmth);
        p[j+c]=base*gain+glow+bevel+shade*(c===2?32:c===1?15:6);
      }
    }
  }
  ctx.putImageData(image,0,0);
}
