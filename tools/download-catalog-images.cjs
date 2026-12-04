// Fetch only manually selected, openly licensed images; no DB writes.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const selection = require('./catalog-image-selection.json');
const folder = path.resolve(__dirname,'../backups/product-images');
const headers = { 'User-Agent': 'DacSanThesisDemo/1.0 (https://github.com/vxlw185/DacSan)' };
const strip = (s) => String(s || '').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
(async()=>{
  await fs.mkdir(path.join(folder,'downloaded'),{recursive:true});
  const chosen={};const titles=[...new Set(Object.values(selection))];
  for(let i=0;i<titles.length;i+=15){
    const params=new URLSearchParams({action:'query',format:'json',titles:titles.slice(i,i+15).join('|'),prop:'imageinfo',iiprop:'url|size|mime|extmetadata',iiurlwidth:'1000',redirects:'1'});
    const response=await fetch('https://commons.wikimedia.org/w/api.php?'+params,{headers,signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('Commons metadata HTTP '+response.status);
    const result=await response.json();
    for(const page of Object.values(result.query?.pages||{})){
      const info=page.imageinfo?.[0],m=info?.extmetadata||{};if(!info)continue;
      const licenseRaw=strip(m.LicenseShortName?.value);
      const license=licenseRaw.match(/CC BY(?:-SA)? [234]\.0|CC0|Public domain/i)?.[0];
      if(!license||!/^image\/(jpeg|png|webp)$/.test(info.mime))continue;
      chosen[page.title.replaceAll('_',' ')]={title:page.title,page:info.descriptionurl,url:info.thumburl||info.url,license,licenseUrl:m.LicenseUrl?.value||'',author:strip(m.Artist?.value),credit:strip(m.Credit?.value),attribution:strip(m.Attribution?.value),description:strip(m.ImageDescription?.value).slice(0,600),mime:info.mime,width:info.thumbwidth||info.width,height:info.thumbheight||info.height};
    }
    for(const alias of [...(result.query.normalized||[]),...(result.query.redirects||[])].reverse()){
      const value=chosen[alias.to.replaceAll('_',' ')];if(value)chosen[alias.from.replaceAll('_',' ')]=value;
    }
  }
  let manifest={};try{manifest=JSON.parse(await fs.readFile(path.join(folder,'selected-images.json'),'utf8'));}catch{}
  for(const [id,title]of Object.entries(selection)){
    const item=chosen[title.replaceAll('_',' ')];
    if(!item){console.log(JSON.stringify({id,unavailable:title}));continue;}
    if(manifest[id]?.page===item.page){console.log(JSON.stringify({id,cached:item.title}));continue;}
    const response=await fetch(item.url,{headers,signal:AbortSignal.timeout(30000)});
    if(!response.ok){console.log(JSON.stringify({id,downloadFailed:response.status}));continue;}
    const type=response.headers.get('content-type')?.split(';')[0];
    if(!/^image\/(jpeg|png|webp)$/.test(type||''))throw Error('Unexpected content type');
    const buffer=Buffer.from(await response.arrayBuffer());
    const extension={ 'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp' }[type];
    const file='downloaded/'+id+extension;
    await fs.writeFile(path.join(folder,file),buffer);
    manifest[id]={...item,mime:type,file,bytes:buffer.length,sha256:crypto.createHash('sha256').update(buffer).digest('hex')};
    await fs.writeFile(path.join(folder,'selected-images.json'),JSON.stringify(manifest,null,2));
    console.log(JSON.stringify({id,downloaded:title,license:item.license,bytes:buffer.length}));
  }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
