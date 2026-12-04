// Download real reference photographs chosen from public image search. No AI.
// Source links are recorded; an unknown license is never presented as CC.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const selection = require('./catalog-external-image-selection.json');
const folder = path.resolve(__dirname,'../backups/product-images');
(async()=>{
  const file=path.join(folder,'selected-images.json');
  const manifest=JSON.parse(await fs.readFile(file,'utf8'));
  const failures=[];
  for(const[id,item]of Object.entries(selection)){
    if(manifest[id]?.page===item.page){console.log(JSON.stringify({id,cached:true}));continue;}
    try{
      const response=await fetch(item.image,{headers:{'User-Agent':'Mozilla/5.0 DacSanThesisImageReview/1.0','Referer':item.page},signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error('HTTP '+response.status);
      const reportedMime=response.headers.get('content-type')?.split(';')[0];
      const mime=reportedMime==='image/jpg'?'image/jpeg':reportedMime;
      if(!/^image\/(jpeg|png|webp)$/.test(mime||''))throw Error('Not an image');
      const buffer=Buffer.from(await response.arrayBuffer());
      const local='downloaded/'+id+{'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[mime];
      await fs.writeFile(path.join(folder,local),buffer);
      manifest[id]={title:'Reference photograph',page:item.page,url:item.image,license:'License not independently verified',licenseUrl:'',author:'Source: '+new URL(item.page).hostname,credit:'Photograph found on the linked page; no claim of original authorship',mime,file:local,bytes:buffer.length,sha256:crypto.createHash('sha256').update(buffer).digest('hex'),source:'public-web-photograph'};
      await fs.writeFile(file,JSON.stringify(manifest,null,2));console.log(JSON.stringify({id,downloaded:true,bytes:buffer.length}));
    }catch(error){failures.push(id);console.log(JSON.stringify({id,failed:error.message}));}
  }
  console.log(JSON.stringify({photographs:Object.keys(manifest).length,failures}));
  if(failures.length)process.exitCode=1;
})().catch(()=>{console.error('Photograph download failed');process.exitCode=1;});
