"""Build editable Vietnamese report artifacts, without a cover page.

Dependencies: python-docx, Pillow, qrcode, markdown. No application secrets read.
"""
from pathlib import Path
from datetime import date
import sys, re, json, html

ROOT = Path(__file__).resolve().parents[1]
PRIVATE_LIB = ROOT / 'backups/tools/report-python'
if PRIVATE_LIB.exists():
    sys.path.insert(0, str(PRIVATE_LIB))
import markdown
import qrcode
from PIL import Image, ImageDraw, ImageFont
from lxml import html as lh
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH

OUT = ROOT / 'TaiLieu/BaoCaoDoAn'
ASSETS = OUT / 'hinh-anh'
DIAGRAMS = OUT / 'so-do'
GREEN = '#0F6E56'
FONT_FILE = Path('C:/Windows/Fonts/arial.ttf')
FONT_BOLD = Path('C:/Windows/Fonts/arialbd.ttf')


def diagram(name, title, nodes, edges, width=1600, height=1000):
    """Draw deterministic software diagrams and emit separate Mermaid sources."""
    image = Image.new('RGB', (width, height), 'white')
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(str(FONT_FILE), 25)
    bold = ImageFont.truetype(str(FONT_BOLD), 27)
    small = ImageFont.truetype(str(FONT_FILE), 21)
    draw.text((35, 20), title, font=ImageFont.truetype(str(FONT_BOLD), 34), fill=GREEN)
    lookup = {n[0]: n for n in nodes}
    mermaid = ['flowchart LR']
    for source, target, label, logical in edges:
        a, b = lookup[source], lookup[target]
        ax, ay, aw, ah = a[1:5]
        bx, by, bw, bh = b[1:5]
        if abs((bx+bw/2)-(ax+aw/2)) > abs((by+bh/2)-(ay+ah/2)):
            start = (ax+aw if bx > ax else ax, ay+ah/2)
            end = (bx if bx > ax else bx+bw, by+bh/2)
        else:
            start = (ax+aw/2, ay+ah if by > ay else ay)
            end = (bx+bw/2, by if by > ay else by+bh)
        color = '#667085' if logical else '#1F6452'
        if logical:
            length = ((end[0]-start[0])**2+(end[1]-start[1])**2)**0.5
            steps = max(1, int(length/12))
            for i in range(0, steps, 2):
                t, u = i/steps, min(1, (i+1)/steps)
                draw.line([(start[0]+(end[0]-start[0])*t, start[1]+(end[1]-start[1])*t),
                           (start[0]+(end[0]-start[0])*u, start[1]+(end[1]-start[1])*u)], fill=color, width=3)
        else:
            draw.line([start, end], fill=color, width=4)
        import math
        angle = math.atan2(end[1]-start[1], end[0]-start[0])
        draw.polygon([end, (end[0]-15*math.cos(angle-.4),end[1]-15*math.sin(angle-.4)),
                      (end[0]-15*math.cos(angle+.4),end[1]-15*math.sin(angle+.4))], fill=color)
        if label:
            mid = ((start[0]+end[0])/2, (start[1]+end[1])/2)
            box = draw.textbbox((0,0), label, font=small)
            tw = box[2]-box[0]
            draw.rectangle((mid[0]-tw/2-5,mid[1]-15,mid[0]+tw/2+5,mid[1]+15), fill='white')
            draw.text((mid[0]-tw/2,mid[1]-13), label, font=small, fill=color)
        mermaid.append(f'    {source} {"-.->" if logical else "-->"}' + (f'|"{label}"|' if label else '') + f' {target}')
    for ident, x, y, w, h, heading, lines in nodes:
        draw.rounded_rectangle((x,y,x+w,y+h), radius=14, fill='#F5FAF7', outline=GREEN, width=3)
        draw.rounded_rectangle((x,y,x+w,y+48), radius=12, fill=GREEN)
        draw.rectangle((x,y+30,x+w,y+48),fill=GREEN)
        draw.text((x+16,y+9), heading, font=bold, fill='white')
        size=25
        while True:
            body_font=ImageFont.truetype(str(FONT_FILE),size)
            wrapped=[]
            for line in lines:
                current=''
                for word in line.split():
                    candidate=(current+' '+word).strip()
                    if current and draw.textlength(candidate,font=body_font)>w-32:
                        wrapped.append(current);current=word
                    else:current=candidate
                wrapped.append(current)
            if len(wrapped)*(size+7)<=h-68 or size<=18:break
            size-=1
        for i,line in enumerate(wrapped):
            draw.text((x+16,y+61+i*(size+7)),line,font=body_font,fill='#243C36')
        label = '<br/>'.join([heading]+lines).replace('"', "'")
        mermaid.append(f'    {ident}["{label}"]')
    draw.text((35,height-40), 'Nét liền: luồng hoặc FK được mô tả. Nét đứt: liên hệ logic, chưa có FK tương ứng.' if name.startswith('erd') else 'Nguồn: mã nguồn và cấu hình triển khai của đồ án, tổng hợp ngày 04/12/2026.', font=small, fill='#56616D')
    image.save(ASSETS / (name+'.png'))
    (DIAGRAMS/(name+'.mmd')).write_text('\n'.join(mermaid)+'\n', encoding='utf-8')


def make_diagrams():
    diagram('kien-truc','Kiến trúc triển khai website',[
        ('client',40,320,350,180,'Trình duyệt',['HTML / CSS / JavaScript','Khách / nhân viên / quản lý','HTTPS cùng origin']),
        ('web',560,320,380,180,'Render Web Service',['Node.js / Express 5','Nghiệp vụ và phân quyền','Frontend + API']),
        ('db',1160,100,390,180,'Supabase PostgreSQL',['Schema dacsan','Session pooler / TLS','14 bảng + 2 view']),
        ('store',1160,395,390,170,'Supabase Storage',['Bucket product-images','Backend ghi bằng key riêng','Trình duyệt đọc ảnh public']),
        ('ai',1160,690,390,165,'Tầng mô hình ngôn ngữ',['API tương thích OpenAI','hoặc Ollama cấu hình','Model tùy Environment']),
    ], [('client','web','HTTPS',False),('web','db','SQL / transaction',False),('web','store','Upload',False),('web','ai','Ngữ cảnh / kết quả',False)])
    diagram('use-case','Tác nhân và nhóm chức năng',[
        ('guest',40,100,340,140,'Khách vãng lai',['Chưa đăng nhập']),('customer',40,320,340,140,'Khách tài khoản',['Có phiên hợp lệ']),
        ('staff',40,540,340,140,'Nhân viên',['Quyền nghiệp vụ']),('manager',40,760,340,140,'Quản lý',['Quyền quản lý bổ sung']),
        ('shop',710,100,820,140,'Tra cứu và mua hàng',['Danh mục, tìm/lọc, chi tiết, giỏ, gửi đơn, chat công khai']),
        ('account',710,320,820,140,'Chức năng theo tài khoản',['Đăng nhập, đơn của tôi, hội thoại của tôi']),
        ('admin',710,540,820,140,'Vận hành cửa hàng',['Sản phẩm/ảnh, đơn, khách, nhập kho, kiểm kê']),
        ('manage',710,760,820,140,'Quản lý hệ thống',['Nhân sự, reset mật khẩu, xóa món hợp lệ, reindex']),
    ], [('guest','shop','',False),('customer','shop','',False),('customer','account','',False),('staff','admin','',False),('manager','admin','',False),('manager','manage','',False)])
    diagram('erd-ban-hang','Quan hệ bán hàng và kho',[
        ('kh',40,100,360,145,'KhachHang',['PK MaKH']),('nv',40,510,360,145,'NhanVien',['PK MaNV']),
        ('dh',590,100,380,160,'DonHang',['PK MaDon','FK MaKH, MaNVXuLy']),
        ('ls',590,390,380,160,'LichSuDonHang',['PK MaLS','FK MaDon, MaNV']),
        ('kk',590,810,380,145,'KiemKe',['PK MaKiemKe; FK MaNV']),
        ('ct',1170,100,380,160,'ChiTietDonHang',['PK MaCT; FK MaDon','MaMon: liên hệ logic']),
        ('mon',1170,410,380,145,'MonAn',['PK MaMon']),
        ('pk',1170,730,380,160,'PhieuKho',['PK MaPhieu; FK MaNV','MaMon, MaDon: liên hệ logic']),
        ('ctkk',1170,1060,380,145,'ChiTietKiemKe',['PK MaCT; FK MaKiemKe','MaMon: liên hệ logic']),
    ], [('kh','dh','1:n',False),('nv','dh','xử lý',False),('dh','ct','1:n',False),('dh','ls','1:n',False),('nv','ls','xử lý',False),('nv','kk','1:n',False),('nv','pk','1:n',False),('kk','ctkk','1:n',False),('ct','mon','mã món',True),('pk','mon','mã món',True),('pk','dh','mã đơn',True),('ctkk','mon','mã món',True)],height=1300)
    diagram('erd-hoi-thoai','Hội thoại, phiên và cấu hình',[
        ('kh',40,120,370,145,'KhachHang',['PK MaKH']),('ctc',610,120,380,160,'CuocTroChuyen',['PK MaCTC','FK MaKH']),('tn',1180,120,370,160,'TinNhanChat',['PK MaTN','FK MaCTC']),
        ('nv',40,510,370,145,'NhanVien',['PK MaNV']),('session',610,510,380,185,'PhienDangNhap',['PK MaToken (hash)','MaTK + LoaiTK','Không có FK đa hình']),
        ('config',1180,510,370,150,'CauHinh',['PK Khoa; GiaTri']),('metrics',1180,780,370,140,'ChatMetrics',['PK MaLog; số đo chat']),
    ], [('kh','ctc','1:n',False),('ctc','tn','1:n',False),('session','kh','MaTK',True),('session','nv','MaTK',True)])
    diagram('dat-hang','Giao dịch tạo đơn và rollback',[
        ('req',40,130,420,150,'Nhận yêu cầu',['Người nhận + món/số lượng','Kiểm tra và gộp dòng trùng']),
        ('tx',600,130,420,150,'Bắt đầu transaction',['Cùng connection PostgreSQL','Khóa hàng tồn FOR UPDATE']),
        ('price',1140,130,420,150,'Kiểm tồn và tính tiền',['Giá lấy từ DB','Không tin giá client']),
        ('save',1140,490,420,185,'Ghi thay đổi',['Đơn + chi tiết + lịch sử','Trừ tồn + phiếu kho','Nếu mọi bước hợp lệ']),
        ('ok',600,490,420,150,'COMMIT',['Trả mã đơn và tổng tiền']),('fail',40,490,420,150,'ROLLBACK',['Không giữ thay đổi dở dang','Trả lỗi khi không hợp lệ']),
    ], [('req','tx','Hợp lệ',False),('tx','price','',False),('price','save','Đủ tồn',False),('save','ok','Thành công',False),('price','fail','Lỗi',False),('save','fail','Lỗi',False)],height=850)
    diagram('trang-thai-don','Chuyển trạng thái đơn hàng',[
        ('new',40,160,330,140,'moi',['Đơn vừa tạo']),('prep',440,160,330,140,'dang_chuan_bi',['Đang chuẩn bị']),
        ('ship',840,160,330,140,'dang_giao',['Đang giao']),('done',1240,160,330,140,'hoan_tat',['Trạng thái kết thúc']),
        ('cancel',630,590,420,160,'da_huy',['Hoàn kho đúng một lần','Trạng thái kết thúc']),
    ], [('new','prep','',False),('prep','ship','',False),('ship','done','',False),('new','cancel','Hủy hợp lệ',False),('prep','cancel','Hủy hợp lệ',False),('ship','cancel','Hủy hợp lệ',False)],height=900)
    diagram('chatbot','Luồng xử lý câu hỏi chatbot',[
        ('q',40,120,400,160,'Câu hỏi + ngữ cảnh',['Chuẩn bị quyền và hội thoại','Đọc sản phẩm đang hiển thị']),
        ('fast',600,120,400,160,'Fast-path',['Quy tắc / dữ liệu xác định','Giá, tồn, thông tin trực tiếp']),
        ('reply',1160,120,400,160,'Phản hồi',['JSON hoặc streaming','Lưu hội thoại theo quyền']),
        ('rag',40,570,400,190,'Truy xuất ngữ cảnh',['Chuẩn hóa / mở rộng từ','BM25; vector khi khả dụng','RRF + rerank nghiệp vụ']),
        ('limit',600,570,400,160,'Giới hạn + cache',['Giới hạn tác vụ / hàng đợi','Không cache chung cá nhân']),
        ('llm',1160,570,400,185,'Mô hình / dự phòng',['Nhà cung cấp cấu hình','Theo dõi lỗi và số đo','Không bảo đảm luôn đúng']),
    ], [('q','fast','',False),('fast','reply','Xử lý được',False),('fast','rag','Cần tư vấn',False),('rag','limit','',False),('limit','llm','Được cấp lượt',False),('llm','reply','',False)])


def data_dictionary():
    schema = (ROOT/'backend/database/schema.sql').read_text(encoding='utf-8')
    lines = ['# Phụ lục cấu trúc cơ sở dữ liệu', '', 'Nguồn: `backend/database/schema.sql`, schema PostgreSQL `dacsan`. Phụ lục chỉ chứa định nghĩa, không có dữ liệu người dùng. Kiểu và ràng buộc giữ theo cài đặt hiện tại.', '']
    for match in re.finditer(r'CREATE TABLE IF NOT EXISTS "dacsan"\."([^"]+)"\s*\((.*?)\n\s*\);',schema,re.S):
        name, body = match.groups()
        lines += [f'## {name}', '', '| Cột | Kiểu và ràng buộc trong schema |', '| --- | --- |']
        for column in re.finditer(r'^\s*"([^"]+)"\s+(.+?)(?=\n\s*"|\Z)',body,re.M|re.S):
            col, spec = column.groups()
            spec = re.sub(r'--[^\n]*','',spec)
            spec = re.sub(r'\s+',' ',spec).strip().rstrip(',')
            lines.append(f'| `{col}` | `{spec.replace("|", "/")}` |')
        lines.append('')
    lines += ['## View và lưu ý quan hệ', '', '- `V_TonKho`: tổng hợp thông tin tồn và cảnh báo theo sản phẩm.', '- `V_ThongKeKhachHang`: tổng hợp đơn và chi tiêu theo khách theo định nghĩa view.', '- Một số mã món trong chi tiết đơn/phiếu kho/kiểm kê là liên hệ nghiệp vụ, không có FK tới MonAn; không vẽ như FK vật lý.', '- `PhienDangNhap.MaTK` liên kết đa hình theo LoaiTK, không có FK trực tiếp.', '- `DOUBLE PRECISION` đang dùng cho tiền và timestamp chủ yếu lưu TEXT; cần cân nhắc chuẩn hóa khi mở rộng.', '']
    (OUT/'PHU_LUC_CSDL.md').write_text('\n'.join(lines),encoding='utf-8')


def inline(paragraph, element):
    if element.text:
        paragraph.add_run(element.text)
    for child in element:
        if child.tag == 'img':
            image_path = OUT / child.get('src')
            if not image_path.exists():
                raise FileNotFoundError(image_path)
            width = 3 if image_path.name.startswith('qr-') else 6 if 'man-hinh-nho' in image_path.name else 15
            paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            paragraph.add_run().add_picture(str(image_path),width=Cm(width))
        else:
            text = ''.join(child.itertext())
            run = paragraph.add_run(text)
            if child.tag in ('strong','b'): run.bold=True
            if child.tag in ('em','i'): run.italic=True
            if child.tag == 'code': run.font.name='Consolas'; run.font.size=Pt(10)
            if child.tag == 'a': run.font.color.rgb=RGBColor.from_string('0F6E56'); run.underline=True
        if child.tail: paragraph.add_run(child.tail)


def build_document(source, basename):
    text=source.read_text(encoding='utf-8')
    rendered=markdown.markdown(text,extensions=['tables','fenced_code'])
    body=lh.fragment_fromstring(rendered,create_parent='div')
    document=Document()
    section=document.sections[0]
    section.page_width=Cm(21);section.page_height=Cm(29.7)
    section.top_margin=Cm(2);section.bottom_margin=Cm(2)
    section.left_margin=Cm(3);section.right_margin=Cm(2)
    normal=document.styles['Normal'];normal.font.name='Times New Roman';normal.font.size=Pt(13)
    normal.paragraph_format.line_spacing=1.3;normal.paragraph_format.space_after=Pt(6)
    for name,size in [('Heading 1',16),('Heading 2',14),('Heading 3',13)]:
        style=document.styles[name];style.font.name='Times New Roman';style.font.size=Pt(size);style.font.color.rgb=RGBColor(0,0,0)
        style.paragraph_format.keep_with_next=True
    footer=section.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
    field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');footer._p.append(field)
    heading_count=0
    skip_toc_list=False
    for element in body:
        tag=element.tag
        if tag in ('h1','h2','h3','h4'):
            if basename=='BAO_CAO_DO_AN' and ''.join(element.itertext())=='Mục lục':
                p=document.add_paragraph('Mục lục');p.paragraph_format.page_break_before=True
                p.runs[0].bold=True;p.runs[0].font.size=Pt(16)
                toc=document.add_paragraph()
                field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'TOC \\o "1-2" \\h \\z \\u')
                toc._p.append(field);skip_toc_list=True
                continue
            p=document.add_heading(''.join(element.itertext()),level=min(int(tag[1]),3))
            if tag=='h1':
                if heading_count: p.paragraph_format.page_break_before=True
                heading_count+=1
        elif tag=='p':
            p=document.add_paragraph();inline(p,element)
            if element.find('img') is not None:
                p.paragraph_format.keep_with_next=True
                caption=document.add_paragraph(element.find('img').get('alt',''))
                caption.alignment=WD_ALIGN_PARAGRAPH.CENTER
                caption.paragraph_format.space_after=Pt(8)
                for r in caption.runs:r.italic=True;r.font.size=Pt(10)
        elif tag in ('ul','ol'):
            if skip_toc_list:
                skip_toc_list=False
                continue
            for index,item in enumerate(element.findall('li'),1):
                p=document.add_paragraph(style='List Bullet' if tag=='ul' else 'List Number');inline(p,item)
        elif tag=='pre':
            p=document.add_paragraph(''.join(element.itertext()).strip())
            for run in p.runs:run.font.name='Consolas';run.font.size=Pt(9)
            p.paragraph_format.line_spacing=1
        elif tag=='table':
            rows=element.findall('.//tr');cols=max(len(row) for row in rows)
            table=document.add_table(rows=0,cols=cols);table.style='Table Grid'
            for index,row in enumerate(rows):
                cells=table.add_row().cells
                for col,cell in enumerate(row):
                    p=cells[col].paragraphs[0];inline(p,cell);p.paragraph_format.line_spacing=1.05;p.paragraph_format.space_after=Pt(3)
                    for run in p.runs:run.font.size=Pt(10)
                properties=table.rows[-1]._tr.get_or_add_trPr();properties.append(OxmlElement('w:cantSplit'))
                if index==0:
                    properties.append(OxmlElement('w:tblHeader'))
                    for cell in cells:
                        for run in cell.paragraphs[0].runs:run.bold=True
            document.add_paragraph()
    document.core_properties.title='Website bán đặc sản Thanh Hóa'
    document.core_properties.subject='Báo cáo đồ án, không có trang bìa'
    document.core_properties.author=''
    document.save(OUT/(basename+'.docx'))
    for paragraph in body.findall('p'):
        picture=paragraph.find('img')
        if picture is not None:
            paragraph.tag='figure'
            caption=lh.Element('figcaption');caption.text=picture.get('alt','');paragraph.append(caption)
    rendered=''.join(lh.tostring(element,encoding='unicode') for element in body)
    css='''@page{size:A4;margin:20mm 18mm 20mm 25mm}body{font:12pt/1.4 "Times New Roman",serif;color:#151515}h1{font-size:17pt;break-before:page;margin:0 0 16pt}h1:first-child{break-before:auto}h2{font-size:14pt;margin:16pt 0 8pt}h1,h2,h3{break-after:avoid}p{text-align:justify;orphans:3;widows:3;margin:0 0 8pt}a{color:#0f6e56;overflow-wrap:anywhere}figure{margin:10pt 0;break-inside:avoid}figcaption{text-align:center;font-style:italic;font-size:10pt}img{display:block;max-width:100%;max-height:185mm;margin:10pt auto;object-fit:contain}img[src*=man-hinh-nho]{width:62mm}img[src*=qr-demo]{width:35mm}table{border-collapse:collapse;width:100%;font-size:9.5pt;margin:10pt 0;table-layout:auto}td,th{border:1px solid #777;padding:5pt;vertical-align:top;overflow-wrap:anywhere}th{background:#edf4ef}thead{display:table-header-group}tr{break-inside:avoid}code{font:9pt Consolas,monospace;overflow-wrap:anywhere}pre{white-space:pre-wrap;background:#f5f5f5;padding:8pt}li{margin:4pt 0}'''
    html_body='<!doctype html><html lang="vi"><meta charset="utf-8"><title>Website bán đặc sản Thanh Hóa</title><style>'+css+'</style><main>'+rendered+'</main></html>'
    (OUT/(basename+'.html')).write_text(html_body,encoding='utf-8')
    print('Built '+basename+'.docx and HTML')


def main():
    OUT.mkdir(parents=True,exist_ok=True);ASSETS.mkdir(exist_ok=True);DIAGRAMS.mkdir(exist_ok=True)
    make_diagrams();data_dictionary()
    qrcode.make('https://dacsan.onrender.com').save(ASSETS/'qr-demo.png')
    for file,base in [('BAO_CAO_DO_AN.md','BAO_CAO_DO_AN'),('PHU_LUC_CSDL.md','PHU_LUC_CSDL'),('KICH_BAN_DEMO.md','KICH_BAN_DEMO')]:
        build_document(OUT/file,base)
    tables=re.findall(r'CREATE TABLE IF NOT EXISTS', (ROOT/'backend/database/schema.sql').read_text(encoding='utf-8'))
    print('Data dictionary tables: '+str(len(tables)))

if __name__=='__main__':main()
