// Operator tool for the reviewed photo set. `prepare` is local only;
// `apply` explicitly writes only image URL/update timestamp to the known project.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const folder = path.join(root,'backups/product-images');
const expectedOrigin = 'https://qdkdowlylxqfpripjtfk.supabase.co';
const expectedRef = 'qdkdowlylxqfpripjtfk';
const publicOrigin = 'https://dacsan.onrender.com';
const bucket = 'product-images';
const hash = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve,ms));
const read = async (name) => JSON.parse(await fs.readFile(path.join(folder,name),'utf8'));
async function prepare() {
  const images = await read('prepared-images.json');
  const catalog = await read('catalog-before.json');
  const expectedIds = require('./catalog-image-plan.json').map((p) => String(p.id)).sort();
  assert.deepEqual(Object.keys(images).sort(),expectedIds,'Incomplete photo selection');
  const result = [];
  for (const [id,item] of Object.entries(images)) {
    assert.ok(![7,43,45].includes(Number(id)));
    assert.equal(item.kind,'photograph');
    assert.equal(hash(await fs.readFile(path.join(folder,item.file))),item.sha256);
    const name = catalog.find((p) => p.id === Number(id))?.name; assert.ok(name);
    const filename = `catalog-food-${id}-${item.sha256}.webp`;
    result.push({id:Number(id),name,filename,imageUrl:expectedOrigin+'/storage/v1/object/public/'+bucket+'/'+filename,
      sha256:item.sha256,bytes:item.bytes,kind:'photograph',sourcePage:item.page,sourceImage:item.url,
      author:item.author,license:item.license==='License not independently verified'?'Ảnh tham khảo từ trang nguồn; chưa xác minh giấy phép tái sử dụng.':item.license,
      licenseUrl:item.licenseUrl?.replace(/^http:/,'https:')||'',attribution:item.attribution||'',processing:item.processing});
  }
  let preparedAt=new Date().toISOString();
  try{const previous=JSON.parse(await fs.readFile(path.join(root,'frontend/product-image-sources.json'),'utf8'));if(JSON.stringify(previous.images)===JSON.stringify(result))preparedAt=previous.preparedAt;}catch{}
  const manifest = {preparedAt,scope:'47 reviewed food photographs; no generated images',images:result};
  await fs.writeFile(path.join(root,'frontend/product-image-sources.json'),JSON.stringify(manifest,null,2)+'\n');
  return {images,manifest,catalog};
}
async function apply() {
  // Keep an explicit project guard; never import db.js (which initializes data).
  require('../backend/node_modules/dotenv').config({path:path.join(root,'backend/.env'),quiet:true});
  const env = process.env, url = new URL(env.DATABASE_URL);
  assert.equal(new URL(env.SUPABASE_URL).origin,expectedOrigin);
  assert.ok(url.hostname===`db.${expectedRef}.supabase.co`||decodeURIComponent(url.username)===`postgres.${expectedRef}`);
  assert.equal(env.SUPABASE_STORAGE_BUCKET||bucket,bucket);
  const {images,manifest,catalog}=await prepare();
  const published=await fetch(publicOrigin+'/product-image-sources.json',{cache:'no-store',signal:AbortSignal.timeout(60000)});
  assert.ok(published.ok,'Publish attribution page/manifest before applying image URLs');
  const credits=await published.json();
  assert.equal(credits.images.length,47);
  for(const image of manifest.images) assert.ok(credits.images.some(i=>i.id===image.id&&i.sha256===image.sha256),'Published sources mismatch');
  const {Client}=require('../backend/node_modules/pg');
  const {postgresConnectionOptions}=require('../backend/database/tls');
  const {createMediaStore}=require('../backend/media');
  const client=new Client({...postgresConnectionOptions(env.DATABASE_URL),connectionTimeoutMillis:15000,statement_timeout:20000});
  client.on('error',()=>{});
  const run=path.join(folder,'apply-'+new Date().toISOString().replace(/[:.]/g,'-'));
  await fs.mkdir(run,{mode:0o700});
  let transaction=false;
  try{
    await client.connect();
    const before=(await client.query('SELECT "MaMon","TenMon","HinhAnh","NgayCapNhat" FROM dacsan."MonAn" ORDER BY "MaMon"')).rows;
    for(const item of manifest.images) assert.equal(before.find(p=>p.MaMon===item.id)?.TenMon,item.name,'Product changed since review');
    await fs.writeFile(path.join(run,'before-image-references.json'),JSON.stringify(before,null,2),{mode:0o600});
    const media=createMediaStore(); assert.equal(media.provider,'supabase');
    let uploaded=0;
    for(const item of manifest.images){
      const data=await fs.readFile(path.join(folder,images[item.id].file)); assert.equal(hash(data),item.sha256);
      let remote;
      for(let attempt=0;attempt<3;attempt++){
        try{remote=await media.upload(data,item.filename,'image/webp',{allowExisting:true});break;}
        catch(error){if(attempt===2)throw error;await pause(1000*(attempt+1));}
      }
      assert.equal(remote,item.imageUrl);
      const response=await fetch(remote,{signal:AbortSignal.timeout(30000)});
      assert.ok(response.ok,'Uploaded image is not public');
      assert.equal(hash(Buffer.from(await response.arrayBuffer())),item.sha256,'Uploaded bytes do not match');
      if(++uploaded%5===0||uploaded===47) console.log('Uploaded and verified photographs: '+uploaded+'/47');
    }
    await fs.writeFile(path.join(run,'uploaded-images.json'),JSON.stringify(manifest,null,2),{mode:0o600});
    await client.query('BEGIN'); transaction=true;
    const locked=(await client.query('SELECT * FROM dacsan."MonAn" WHERE "MaMon"=ANY($1::int[]) ORDER BY "MaMon" FOR UPDATE',[manifest.images.map(p=>p.id)])).rows;
    assert.equal(locked.length,47);
    for(const row of locked) assert.equal(row.HinhAnh,before.find(p=>p.MaMon===row.MaMon).HinhAnh,'Image changed concurrently; abort without overwriting');
    const time=new Date().toISOString();
    for(const item of manifest.images){
      const result=await client.query('UPDATE dacsan."MonAn" SET "HinhAnh"=$1,"NgayCapNhat"=$2 WHERE "MaMon"=$3 AND "HinhAnh" IS NOT DISTINCT FROM $4',[item.imageUrl,time,item.id,before.find(p=>p.MaMon===item.id).HinhAnh]);
      assert.equal(result.rowCount,1);
    }
    const updated=(await client.query('SELECT * FROM dacsan."MonAn" WHERE "MaMon"=ANY($1::int[]) ORDER BY "MaMon"',[manifest.images.map(p=>p.id)])).rows;
    const protectedFields=(row)=>Object.fromEntries(Object.entries(row).filter(([key])=>!['HinhAnh','NgayCapNhat'].includes(key)));
    for(const row of updated)assert.deepEqual(protectedFields(row),protectedFields(locked.find(p=>p.MaMon===row.MaMon)),'An unrelated product field changed; rollback');
    await client.query('COMMIT');transaction=false;
    const after=(await client.query('SELECT "MaMon","HinhAnh" FROM dacsan."MonAn"')).rows;
    for(const item of manifest.images) assert.equal(after.find(p=>p.MaMon===item.id).HinhAnh,item.imageUrl);
    for(const id of [7,43,45]) assert.equal(after.find(p=>p.MaMon===id)?.HinhAnh,before.find(p=>p.MaMon===id)?.HinhAnh);
    const response=await fetch(publicOrigin+'/api/products',{cache:'no-store',signal:AbortSignal.timeout(60000)});
    assert.ok(response.ok);const live=await response.json();
    const verified=manifest.images.filter(item=>live.some(p=>p.id===item.id&&p.image===item.imageUrl)).length;
    assert.equal(verified,47,'Public API has not returned all new image URLs');
    const report={completedAt:new Date().toISOString(),project:expectedRef,updated:47,verifiedPublicApi:verified,updatedColumns:['HinhAnh','NgayCapNhat'],generatedImagesUsed:0,unmodifiedIds:[7,43,45],imagesUploadedAndHashVerified:47};
    await fs.writeFile(path.join(run,'result.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
    console.log(JSON.stringify({report:path.relative(root,path.join(run,'result.json')),...report}));
  }finally{
    if(transaction)await client.query('ROLLBACK').catch(()=>{});
    await client.end().catch(()=>{});
  }
}
const command=process.argv[2];
(command==='prepare'?prepare().then(r=>console.log('Prepared public sources for '+r.manifest.images.length+' photographs')):command==='apply'?apply():Promise.reject(Error('Use prepare or apply')))
  .catch((error)=>{console.error('Photo operation failed ('+(error.code||error.name)+'). Private configuration/details hidden; no automatic deletion of existing data.');process.exitCode=1;});
