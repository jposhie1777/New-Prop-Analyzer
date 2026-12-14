// From docs/emberfall run node tools/bake.cjs with Playwright and Chromium installed.
const { chromium } = require('playwright');
const fs = require('node:fs');
(async () => {
 const browser = await chromium.launch({executablePath:process.env.CHROMIUM});
 try {
  const page = await browser.newPage();
  for(const path of ['js/data.js','tools/light.js'])await page.addScriptTag({path});
  const sources=[];
  for(const [dir,prefix] of Object.entries({units:'u',heroes:'h',decals:'d',ground:'g'})){
    for(const file of fs.readdirSync('art/'+dir).sort()){
      if(!/\.(jpg|webp)$/.test(file))continue;
      let key=file.split('.')[0];
      if(prefix==='h')key=key.replace('_',':');
      sources.push([prefix+':'+key,dir+'/'+file]);
    }
  }
  const index=[];
  fs.mkdirSync('art/royal',{recursive:true});
  for(let start=0;start<sources.length;){
    const ground=sources[start][0].startsWith('g:');
    const items=sources.slice(start,start+16).filter(([k])=>k.startsWith('g:')===ground);
    const [data,boxes]=await page.evaluate(async({items,size})=>{
      const atlas=document.createElement('canvas'), boxes={};
      atlas.width=size*4; atlas.height=size*Math.ceil(items.length/4);
      const ctx=atlas.getContext('2d');
      for(const [i,[key,url]] of items.entries()){
        const im=new Image();im.src=url;await im.decode();
        const c=document.createElement('canvas');
        const ratio=Math.min(1,(size-4)/Math.max(im.width,im.height));
        c.width=Math.round(im.width*ratio);c.height=Math.round(im.height*ratio);
        const x=c.getContext('2d',{willReadFrequently:true});
        x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);light(x,key);
        const left=2+i%4*size,top=2+Math.floor(i/4)*size;
        ctx.drawImage(c,left,top);boxes[key]=[left,top,c.width,c.height];
      }
      return [atlas.toDataURL('image/webp',.90).split(',')[1],boxes];
    },{items:items.map(([key,path])=>[key,"data:image/"+(ground?"jpeg":"webp")+";base64,"+fs.readFileSync("art/"+path).toString("base64")]),size:ground?644:388});
    const file='atlas-'+index.length+'.webp';
    fs.writeFileSync('art/royal/'+file,Buffer.from(data,'base64'));
    index.push({file,boxes});start+=items.length;
  }
  fs.writeFileSync('art/royal/index.json',JSON.stringify(index,null,1)+'\n');
  console.log('Baked',sources.length,'textures in',index.length,'atlases.');
 } finally {await browser.close()}
})();
