import re, os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from PIL import Image

S = os.path.dirname(os.path.abspath(__file__))
SRC = r'd:\DATN-2026\docs\report\main\05_CHUONG_4_CAI_DAT_KIEM_THU_DANH_GIA.md'
OUT = r'd:\DATN-2026\docs\report\docx\05_CHUONG_4_CAI_DAT_KIEM_THU_DANH_GIA_v2.docx'
FONT = 'Times New Roman'
TEXTW = 15.5  # cm

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.left_margin, sec.right_margin, sec.top_margin, sec.bottom_margin = Cm(3.5), Cm(2), Cm(2), Cm(2)

def setfont(style, size, bold=None, color=None):
    style.font.name = FONT; style.font.size = Pt(size)
    style.element.rPr.rFonts.set(qn('w:eastAsia'), FONT)
    if bold is not None: style.font.bold = bold
    style.font.color.rgb = RGBColor(0, 0, 0) if color is None else color

n = doc.styles['Normal']; setfont(n, 13)
n.paragraph_format.line_spacing = 1.3; n.paragraph_format.space_after = Pt(6)
for name, sz in (('Heading 1', 16), ('Heading 2', 14), ('Heading 3', 13)):
    st = doc.styles[name]; setfont(st, sz, True)
    st.paragraph_format.space_before = Pt(12); st.paragraph_format.space_after = Pt(6)
    st.paragraph_format.keep_with_next = True

def runs(p, text, size=None, bold=False, italic=False):
    # tách **đậm** và `mã`
    for part in re.split(r'(\*\*.+?\*\*|`.+?`)', text):
        if not part: continue
        b = bold; t = part; f = None
        if part.startswith('**') and part.endswith('**') and len(part) > 4: t = part[2:-2]; b = True
        elif part.startswith('`') and part.endswith('`') and len(part) > 2: t = part[1:-1]; f = 'Consolas'
        # <br> -> xuống dòng
        segs = re.split(r'<br\s*/?>', t)
        for i, sg in enumerate(segs):
            r = p.add_run(sg); r.bold = b; r.italic = italic
            r.font.name = f or FONT; r._element.rPr.rFonts.set(qn('w:eastAsia'), f or FONT)
            if size: r.font.size = Pt(size)
            if i < len(segs) - 1: r.add_break()

def para(text, align=None, bold=False, italic=False, keep=False, size=None):
    p = doc.add_paragraph()
    runs(p, text, size=size, bold=bold, italic=italic)
    if align == 'c': p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif align != 'l': p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if keep: p.paragraph_format.keep_with_next = True
    return p

def shade(cell, color):
    tcPr = cell._element.get_or_add_tcPr(); sh = OxmlElement('w:shd')
    sh.set(qn('w:val'), 'clear'); sh.set(qn('w:color'), 'auto'); sh.set(qn('w:fill'), color); tcPr.append(sh)

def table(rows):
    ncol = len(rows[0])
    t = doc.add_table(rows=0, cols=ncol); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    # độ rộng cột theo độ dài nội dung
    L = []
    for c in range(ncol):
        m = max(len(re.sub(r'<br\s*/?>', ' ', r[c])) for r in rows[1:] + rows[:1]) if rows else 10
        L.append(min(max(m, 6), 60) ** 0.8)
    tot = sum(L); W = [max(1.5, TEXTW * x / tot) for x in L]
    k = TEXTW / sum(W); W = [w * k for w in W]
    for ri, r in enumerate(rows):
        cells = t.add_row().cells
        if ri > 0 and r[0].startswith('**') and all(not c.strip() for c in r[1:]):
            m = cells[0].merge(cells[-1])
            shade(m, 'EEF3FA')
            pp = m.paragraphs[0]
            pp.paragraph_format.space_after = Pt(2)
            runs(pp, r[0], size=11, bold=True)
            trPr = t.rows[ri]._tr.get_or_add_trPr()
            cs0 = OxmlElement('w:cantSplit'); cs0.set(qn('w:val'), 'true'); trPr.append(cs0)
            continue
        for ci, txt in enumerate(r):
            cell = cells[ci]; cell.width = Cm(W[ci])
            p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(2); p.paragraph_format.line_spacing = 1.15
            runs(p, txt, size=11, bold=(ri == 0))
            if ri == 0: shade(cell, 'D9E2F3'); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if ri == 0:
            trPr = t.rows[0]._tr.get_or_add_trPr(); h = OxmlElement('w:tblHeader'); h.set(qn('w:val'), 'true'); trPr.append(h)
        trPr = t.rows[ri]._tr.get_or_add_trPr(); cs = OxmlElement('w:cantSplit'); cs.set(qn('w:val'), 'true')
        if len(r) < 4: trPr.append(cs)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)

def picture(path):
    w, h = Image.open(path).size
    cw = TEXTW; ch = cw * h / w
    if ch > 22: ch = 22; cw = ch * w / h
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(path, width=Cm(cw))

def code_block(code):
    t = doc.add_table(rows=1, cols=1); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    c = t.rows[0].cells[0]; c.width = Cm(TEXTW); shade(c, 'F5F5F5')
    p = c.paragraphs[0]; p.paragraph_format.space_after = Pt(0); p.paragraph_format.line_spacing = 1.0
    for k, ln in enumerate(code.split('\n')):
        r = p.add_run(ln); r.font.name = 'Consolas'; r.font.size = Pt(9)
        r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Consolas')
        if k < code.count('\n'): r.add_break()
    doc.add_paragraph().paragraph_format.space_after = Pt(2)

def placeholder(txt):
    t = doc.add_table(rows=1, cols=1); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    c = t.rows[0].cells[0]; c.width = Cm(TEXTW); shade(c, 'F2F2F2')
    trPr = t.rows[0]._tr.get_or_add_trPr(); h = OxmlElement('w:trHeight'); h.set(qn('w:val'), str(int(7 * 567))); h.set(qn('w:hRule'), 'atLeast'); trPr.append(h)
    p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run('[Chèn ảnh chụp màn hình: ' + txt + ']'); r.italic = True; r.font.size = Pt(11); r.font.name = FONT
    p.paragraph_format.keep_with_next = True
    doc.add_paragraph().paragraph_format.keep_with_next = True

def footer_page_number():
    p = sec.footer.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run()
    for typ, txt in (('begin', None), (None, 'PAGE'), ('end', None)):
        if typ:
            e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), typ)
        else:
            e = OxmlElement('w:instrText'); e.set(qn('xml:space'), 'preserve'); e.text = txt
        r._r.append(e)
    r.font.name = FONT
footer_page_number()

lines = open(SRC, encoding='utf-8').read().replace('\r', '').split('\n')
i = 0; img_idx = 11; pending_fig = None   # 11 sơ đồ Use Case đầu đã là ảnh PNG trong img/
def imgpath(k):
    return os.path.join(S, 'img', 'ov.png' if k == 0 else f'd{k:02d}.png')
while i < len(lines):
    ln = lines[i]
    mimg = re.match(r'^!\[[^\]]*\]\((.+?)\)\s*$', ln.strip())
    if mimg:
        picture(os.path.normpath(os.path.join(os.path.dirname(SRC), mimg.group(1))))
        if pending_fig:
            para(pending_fig, 'c', bold=True, size=12); pending_fig = None
        i += 1; continue
    if ln.startswith('```') and not ln.startswith('```mermaid'):
        j = i + 1
        while not lines[j].startswith('```'): j += 1
        code_block('\n'.join(lines[i + 1:j]))
        if pending_fig:
            para(pending_fig, 'c', bold=True, size=12); pending_fig = None
        i = j + 1; continue
    mph = re.match(r'^> \[CHÈN ẢNH: (.*)\]\s*$', ln.strip())
    if mph:
        placeholder(mph.group(1))
        if pending_fig:
            para(pending_fig, 'c', bold=True, size=12); pending_fig = None
        i += 1; continue
    if ln.startswith('```mermaid'):
        j = i + 1
        while not lines[j].startswith('```'): j += 1
        picture(imgpath(img_idx)); img_idx += 1
        if pending_fig:
            para(pending_fig, 'c', bold=True, size=12)
            pending_fig = None
        i = j + 1; continue
    if ln.startswith('|'):
        rows = []
        while i < len(lines) and lines[i].startswith('|'):
            cells = [c.strip() for c in lines[i].strip().strip('|').split(' | ')]
            if not re.match(r'^[\s:\-|]+$', lines[i]): rows.append(cells)
            i += 1
        # chuẩn hóa số cột
        nc = len(rows[0]); rows = [r + [''] * (nc - len(r)) if len(r) < nc else r[:nc] for r in rows]
        table(rows); continue
    m = re.match(r'^(#{1,3}) (.*)', ln)
    if m:
        doc.add_heading(m.group(2).strip(), level=len(m.group(1)))
        i += 1; continue
    s = ln.strip()
    if not s: i += 1; continue
    m = re.match(r'^\*\*(Hình \d+\.\d+: .*)\*\*$', s)
    if m: pending_fig = m.group(1); i += 1; continue
    m = re.match(r'^\*\*(Bảng \d+\.\d+: .*)\*\*$', s)
    if m: para(m.group(1), 'c', bold=True, keep=True, size=12); i += 1; continue
    if s.startswith('**') and s.endswith('**') and s.count('**') == 2:
        para(s[2:-2], 'l', bold=True, keep=True); i += 1; continue
    if re.match(r'^\d+\. ', s) or s.startswith('- '):
        p = para(s, None); p.paragraph_format.left_indent = Cm(0.6); i += 1; continue
    if s.startswith('> '): para(s[2:], None, italic=True); i += 1; continue
    para(s); i += 1

os.makedirs(os.path.dirname(OUT), exist_ok=True)
doc.save(OUT)
print('saved', OUT, 'mermaid images', img_idx-11)
