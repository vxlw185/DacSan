"""Check report artifacts and add PDF page numbers. No application data read."""
from pathlib import Path
import sys, json, re, zipfile
ROOT=Path(__file__).resolve().parents[1]
LIB=ROOT/'backups/tools/report-python'
if LIB.exists():sys.path.insert(0,str(LIB))
import pymupdf as fitz
from PIL import Image, ImageDraw
from docx import Document

OUT=ROOT/'TaiLieu/BaoCaoDoAn'
REVIEW=ROOT/'backups/tools/report-review'
REVIEW.mkdir(parents=True,exist_ok=True)
results={}
for name in ['BAO_CAO_DO_AN','PHU_LUC_CSDL','KICH_BAN_DEMO']:
    pdf=fitz.open(OUT/(name+'.pdf'))
    native_word='Word' in (pdf.metadata.get('creator') or '')
    if not native_word and 'dacsan-numbered' not in (pdf.metadata.get('keywords') or ''):
        for index,page in enumerate(pdf):
            page.insert_textbox(fitz.Rect(0,page.rect.height-32,page.rect.width,page.rect.height-14),str(index+1),fontsize=10,fontname='tiro',align=1)
        meta=pdf.metadata;meta['keywords']='dacsan-numbered';pdf.set_metadata(meta)
        temporary=OUT/(name+'.numbered.pdf')
        pdf.save(temporary,garbage=4,deflate=True);pdf.close();temporary.replace(OUT/(name+'.pdf'))
        pdf=fitz.open(OUT/(name+'.pdf'))
    all_text='\n'.join(page.get_text() for page in pdf)
    if '\ufffd' in all_text:raise RuntimeError(name+': Unicode replacement characters')
    first=pdf[0].get_text().strip()
    if name=='BAO_CAO_DO_AN' and not first.startswith('Tóm tắt'):raise RuntimeError('Unexpected cover/first page')
    if name=='BAO_CAO_DO_AN':
        for n in range(1,8):
            if not re.search(r'Chương\s+'+str(n),all_text):raise RuntimeError('Chapter missing')
    document=Document(OUT/(name+'.docx'))
    if not document.paragraphs or (name=='BAO_CAO_DO_AN' and document.paragraphs[0].text!='Tóm tắt'):raise RuntimeError('Unexpected Word cover')
    blank=[n+1 for n,page in enumerate(pdf) if len(page.get_text().strip())<5 and not page.get_images()]
    if blank:raise RuntimeError('Blank PDF pages: '+str(blank))
    if any(page.rect.width>page.rect.height for page in pdf):raise RuntimeError('Unexpected landscape page')
    results[name]={'pages':len(pdf),'wordParagraphs':len(document.paragraphs),'wordTables':len(document.tables),'wordImages':len(document.inline_shapes),'startsWithSummaryWithoutCover':name!='BAO_CAO_DO_AN' or first.startswith('Tóm tắt'),'blankPages':blank}
    thumbs=[]
    for index,page in enumerate(pdf):
        pix=page.get_pixmap(matrix=fitz.Matrix(.42,.42),alpha=False)
        image=Image.frombytes('RGB',[pix.width,pix.height],pix.samples)
        tile=Image.new('RGB',(270,390),'#d9dee3');tile.paste(image,((270-image.width)//2,20));ImageDraw.Draw(tile).text((8,3),str(index+1),fill='black');thumbs.append(tile)
    sheet=Image.new('RGB',(270*4,390*((len(thumbs)+3)//4)),'white')
    for index,thumb in enumerate(thumbs):sheet.paste(thumb,((index%4)*270,(index//4)*390))
    sheet.save(REVIEW/(name+'-contact.png'))
    if name=='BAO_CAO_DO_AN':
        for index in [0,2,min(8,len(pdf)-1),len(pdf)-1]:
            pdf[index].get_pixmap(matrix=fitz.Matrix(1.2,1.2),alpha=False).save(REVIEW/f'page-{index+1}.png')
    pdf.close()
dictionary=(OUT/'PHU_LUC_CSDL.md').read_text(encoding='utf-8')
tables=re.findall(r'^## (\w+)$',dictionary,re.M)
if len(tables)!=14:raise RuntimeError('Data dictionary incomplete')
for source in OUT.glob('*.md'):
    for relative in re.findall(r'!\[[^\]]*\]\(([^)]+)\)',source.read_text(encoding='utf-8')):
        if not (source.parent/relative).exists():raise RuntimeError('Missing report image')
(OUT/'KIEM_TRA_TAI_LIEU.json').write_text(json.dumps({'checkedFor':'Vietnamese text, 7 chapters, no cover, 14 tables, images, page numbering and no blank pages','results':results},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(results,ensure_ascii=False))
