"""Encode selected real photographs as WebP; do not generate/retouch content."""
from pathlib import Path
import sys,json,hashlib
ROOT=Path(__file__).resolve().parents[1]
LIB=ROOT/'backups/tools/report-python'
if LIB.exists():sys.path.insert(0,str(LIB))
from PIL import Image,ImageOps
FOLDER=ROOT/'backups/product-images'
source=json.loads((FOLDER/'selected-images.json').read_text(encoding='utf-8'))
plan=json.loads((ROOT/'tools/catalog-image-plan.json').read_text(encoding='utf-8'))
ids={str(p['id']) for p in plan}
if set(source)!=ids:raise RuntimeError('Photograph selection incomplete')
destination=FOLDER/'optimized';destination.mkdir(exist_ok=True)
result={}
for ident in sorted(ids,key=int):
    item=source[ident]
    if item.get('source') not in (None,'public-web-photograph'):raise RuntimeError('Unexpected image provenance')
    if not item['page'].startswith('https://'):raise RuntimeError('Missing public source')
    file=FOLDER/item['file']
    if hashlib.sha256(file.read_bytes()).hexdigest()!=item['sha256']:raise RuntimeError('Downloaded file changed')
    with Image.open(file) as original:
        image=ImageOps.exif_transpose(original).convert('RGB')
        output=destination/(ident+'.webp')
        image.save(output,'WEBP',quality=85,method=6)
        data=output.read_bytes()
        result[ident]={**item,'originalFile':item['file'],'file':'optimized/'+output.name,'mime':'image/webp','width':image.width,'height':image.height,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'kind':'photograph','processing':'WebP encoding and EXIF orientation only; no AI generation, retouching or content replacement'}
(FOLDER/'prepared-images.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'photographs':len(result),'totalBytes':sum(v['bytes'] for v in result.values()),'largestBytes':max(v['bytes'] for v in result.values()),'generatedImages':0}))
