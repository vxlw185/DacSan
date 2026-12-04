const fs = require('node:fs/promises');
const path = require('node:path');
const articles = require('./catalog-wiki-titles.json');
const output = path.resolve(__dirname,'../backups/product-images/commons-candidates.json');
const headers = { 'User-Agent': 'DacSanThesisDemo/1.0 (https://github.com/vxlw185/DacSan)' };
const strip = (s) => String(s || '').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
async function api(domain, params) {
  const r=await fetch('https://'+domain+'/w/api.php?'+new URLSearchParams({action:'query',format:'json',...params}),{headers,signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error(domain+' HTTP '+r.status);return r.json();
}
(async()=>{
  const data=await api('vi.wikipedia.org',{titles:[...new Set(Object.values(articles))].join('|'),prop:'pageimages',piprop:'name',redirects:'1'});
  const aliases=new Map([...(data.query.normalized||[]),...(data.query.redirects||[])].map(r=>[r.from,r.to]));
  const resolve=(s)=>{for(let i=0;i<5&&aliases.has(s);i++)s=aliases.get(s);return s;};
  const pages=new Map(Object.values(data.query.pages).map(p=>[p.title,p]));
  const titles=[...new Set(Object.values(articles).map(t=>pages.get(resolve(t))?.pageimage).filter(Boolean))].map(t=>'File:'+t);
  const infos=new Map();
  for(let i=0;i<titles.length;i+=20){
    const result=await api('commons.wikimedia.org',{titles:titles.slice(i,i+20).join('|'),prop:'imageinfo',iiprop:'url|size|extmetadata',iiurlwidth:'1000'});
    for(const page of Object.values(result.query.pages)){
      const info=page.imageinfo?.[0],m=info?.extmetadata||{};if(!info)continue;
      const item={title:page.title,page:info.descriptionurl,url:info.thumburl||info.url,originalUrl:info.url,width:info.thumbwidth||info.width,height:info.thumbheight||info.height,license:strip(m.LicenseShortName?.value),licenseUrl:m.LicenseUrl?.value||'',author:strip(m.Artist?.value),credit:strip(m.Credit?.value),attribution:strip(m.Attribution?.value),description:strip(m.ImageDescription?.value).slice(0,600),source:'vi-wikipedia-lead'};
      if(/^(CC BY(?:-SA)? [234]\.0|CC0|Public domain)$/i.test(item.license)&&!/\.svg$/i.test(page.title))infos.set(page.title.replaceAll('_',' '),item);
    }
  }
  const candidates=JSON.parse(await fs.readFile(output,'utf8'));
  for(const [id,article]of Object.entries(articles)){
    const file=pages.get(resolve(article))?.pageimage;const match=infos.get(('File:'+file).replaceAll('_',' '));
    if(match){candidates[id]=[match,...(candidates[id]||[]).filter(c=>c.page!==match.page)];console.log(JSON.stringify({id,article,file:match.title}));}
    else console.log(JSON.stringify({id,article,file:null}));
  }
  await fs.writeFile(output,JSON.stringify(candidates,null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
