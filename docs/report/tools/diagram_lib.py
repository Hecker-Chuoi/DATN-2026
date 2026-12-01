# -*- coding: utf-8 -*-
"""Bộ vẽ sơ đồ dùng chung (matplotlib) theo phong cách Visual Paradigm / draw.io của tài liệu tham khảo:
- activity(): sơ đồ hoạt động có làn (swimlane)
- Canvas + Box + connect(): khối, sơ đồ lớp, ERD
- block(): khối kiến trúc (tiêu đề + danh sách chức năng nền xanh lá)
"""
import os, textwrap, math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, FancyBboxPatch, Circle, Polygon, Ellipse

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img'))
CYAN = '#7ecff5'
CYAN_L = '#cfeaf9'
ORANGE = '#f4b678'
GREEN = '#d5e8d4'
GREEN_E = '#82b366'


class Canvas:
    """Toạ độ tính bằng inch, trục y hướng xuống."""

    def __init__(self, w, h):
        self.fig, self.ax = plt.subplots(figsize=(w, h))
        self.ax.set_xlim(0, w)
        self.ax.set_ylim(h, 0)
        self.ax.axis('off')
        self.w, self.h = w, h

    def save(self, name, dpi=200):
        self.fig.savefig(os.path.join(OUT, name), dpi=dpi, bbox_inches='tight', facecolor='white')
        plt.close(self.fig)
        print('ok', name)

    # ---- tiện ích ----
    def text(self, x, y, s, **kw):
        kw.setdefault('ha', 'center')
        kw.setdefault('va', 'center')
        kw.setdefault('fontsize', 9)
        if 'z' in kw:
            kw['zorder'] = kw.pop('z')
        return self.ax.text(x, y, s, **kw)

    def rect(self, x, y, w, h, fc='white', ec='black', lw=1.0, z=1, **kw):
        self.ax.add_patch(Rectangle((x, y), w, h, fc=fc, ec=ec, lw=lw, zorder=z, **kw))

    def line(self, pts, lw=1.0, c='black', ls='-', z=2):
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        self.ax.plot(xs, ys, c=c, lw=lw, ls=ls, zorder=z, solid_capstyle='butt')

    def package(self, x, y, w, h, title, fs=9):
        """Khung gói kiểu Visual Paradigm: tab nhỏ phía trên bên trái, nền xanh."""
        self.rect(x, y, 1.1, 0.22, fc=CYAN, z=0)
        self.rect(x, y + 0.22, w, h - 0.22, fc=CYAN, z=0)
        self.text(x + w / 2, y + 0.38, title, fontsize=fs, fontweight='bold')


# --------------------------------------------------------------------------- khối bảng/lớp
class Box:
    def __init__(self, cv, x, y, w, title, rows, kind='class', fs=7.6, header_fc='white', row_fc='white',
                 stereotype=None):
        self.cv, self.x, self.y, self.w = cv, x, y, w
        rh = fs * 0.0245 + 0.045
        self.rh = rh
        hh = rh * 1.25 + (rh * 0.8 if stereotype else 0)
        self.h = hh + max(len(rows), 1) * rh + 0.06
        cv.rect(x, y, w, hh, fc=header_fc, z=3)
        cv.rect(x, y + hh, w, self.h - hh, fc=row_fc, z=3)
        ty = y + hh / 2
        if stereotype:
            cv.text(x + w / 2, y + rh * 0.5, f'<<{stereotype}>>', fontsize=fs - 0.5, z=4)
            ty = y + rh * 0.9 + rh * 0.6
        cv.text(x + w / 2, ty, title, fontsize=fs + 0.6, fontweight='bold', zorder=4)
        yy = y + hh + 0.03 + rh / 2
        for r in rows:
            if kind == 'er':
                mark, name, typ = r
                if mark == 'PK':
                    cv.ax.add_patch(Circle((x + 0.11, yy), 0.055, fc='#f2c200', ec='#8a6d00', lw=0.6, zorder=4))
                elif mark == 'FK':
                    cv.ax.add_patch(Circle((x + 0.11, yy), 0.055, fc='#7bbf6a', ec='#3b7a2c', lw=0.6, zorder=4))
                else:
                    cv.ax.add_patch(Rectangle((x + 0.06, yy - 0.04), 0.1, 0.08, fc='#cfe3f7', ec='#4a78a8', lw=0.5, zorder=4))
                cv.text(x + 0.24, yy, name, ha='left', fontsize=fs, fontweight='bold' if mark == 'PK' else 'normal', zorder=4)
                cv.text(x + w - 0.07, yy, typ, ha='right', fontsize=fs - 0.4, color='#333', zorder=4)
            else:
                cv.text(x + 0.08, yy, r, ha='left', fontsize=fs, zorder=4)
            yy += rh

    # điểm neo
    def cx(self): return self.x + self.w / 2
    def cy(self): return self.y + self.h / 2
    def left(self): return (self.x, self.cy())
    def right(self): return (self.x + self.w, self.cy())
    def top(self): return (self.cx(), self.y)
    def bottom(self): return (self.cx(), self.y + self.h)


def _marker(cv, p, d, kind, size=0.13):
    """Vẽ ký hiệu đầu mút tại p; d = vector đơn vị hướng VÀO hộp (từ ngoài vào p)."""
    dx, dy = d
    px, py = -dy, dx            # vuông góc
    if kind in ('one', 'many', 'zero_one', 'zero_many'):
        ox, oy = p[0] - dx * size, p[1] - dy * size
        if kind in ('many', 'zero_many'):
            for s in (-1, 0, 1):
                cv.line([(ox, oy), (p[0] + px * size * 0.55 * s, p[1] + py * size * 0.55 * s)], lw=0.9)
        else:
            cv.line([(ox + px * size * 0.5, oy + py * size * 0.5), (ox - px * size * 0.5, oy - py * size * 0.5)], lw=1.1)
            cv.line([(p[0] + px * size * 0.5, p[1] + py * size * 0.5), (p[0] - px * size * 0.5, p[1] - py * size * 0.5)], lw=1.1)
        if kind.startswith('zero'):
            cx_, cy_ = p[0] - dx * size * 2.0, p[1] - dy * size * 2.0
            cv.ax.add_patch(Circle((cx_, cy_), size * 0.45, fc='white', ec='black', lw=0.9, zorder=5))
    elif kind in ('diamond', 'diamond_open'):
        a = (p[0] - dx * size * 2.0, p[1] - dy * size * 2.0)
        m1 = (p[0] - dx * size + px * size * 0.6, p[1] - dy * size + py * size * 0.6)
        m2 = (p[0] - dx * size - px * size * 0.6, p[1] - dy * size - py * size * 0.6)
        cv.ax.add_patch(Polygon([p, m1, a, m2], closed=True, fc='black' if kind == 'diamond' else 'white',
                                ec='black', lw=0.9, zorder=5))
    elif kind == 'arrow':
        a1 = (p[0] - dx * size + px * size * 0.5, p[1] - dy * size + py * size * 0.5)
        a2 = (p[0] - dx * size - px * size * 0.5, p[1] - dy * size - py * size * 0.5)
        cv.line([a1, p, a2], lw=1.0)


def connect(cv, a, b, ka='none', kb='none', la=None, lb=None, ls='-', via=None, side=None, oa=0.0, ob=0.0, via_off=0.0):
    """Nối hộp a với hộp b bằng đường gấp khúc vuông góc.
    side: 'h' (ra/vào cạnh trái-phải; hai hộp ở hai cột kề nhau) hoặc 'v' (cạnh trên-dưới; hai hàng kề nhau).
    oa, ob: độ lệch điểm nối dọc theo cạnh (tỉ lệ -0.4..0.4) để các đường không chồng nhau."""
    if side is None:
        side = 'h' if abs(a.cx() - b.cx()) - (a.w + b.w) / 2 > abs(a.cy() - b.cy()) - (a.h + b.h) / 2 else 'v'
    if side == 'h':
        right = a.cx() < b.cx()
        ya, yb = a.cy() + oa * a.h, b.cy() + ob * b.h
        pa = (a.x + a.w, ya) if right else (a.x, ya)
        pb = (b.x, yb) if right else (b.x + b.w, yb)
        mx = ((pa[0] + pb[0]) / 2 if via is None else via) + via_off
        pts = [pa, (mx, pa[1]), (mx, pb[1]), pb]
        da = (-1, 0) if right else (1, 0)
        db = (1, 0) if right else (-1, 0)
    else:
        down = a.cy() < b.cy()
        xa, xb = a.cx() + oa * a.w, b.cx() + ob * b.w
        pa = (xa, a.y + a.h) if down else (xa, a.y)
        pb = (xb, b.y) if down else (xb, b.y + b.h)
        my = ((pa[1] + pb[1]) / 2 if via is None else via) + via_off
        pts = [pa, (pa[0], my), (pb[0], my), pb]
        da = (0, -1) if down else (0, 1)
        db = (0, 1) if down else (0, -1)
    cv.line(pts, ls=ls)
    _marker(cv, pa, da, ka)
    _marker(cv, pb, db, kb)
    if la:
        cv.text(pa[0] + (0.14 if side == 'v' else -da[0] * 0.2), pa[1] + (-da[1] * 0.16 if side == 'v' else -0.1), la, fontsize=7)
    if lb:
        cv.text(pb[0] + (0.14 if side == 'v' else -db[0] * 0.2), pb[1] + (-db[1] * 0.16 if side == 'v' else -0.1), lb, fontsize=7)


# ------------------------------------------------------------------------- sơ đồ hoạt động
def activity(fname, title, lanes, steps, lane_w=3.3, fs=9, wrap=26):
    """lanes: ['Quản trị viên', 'Hệ thống'...]; steps: [(chỉ số làn, 'nội dung'), ...] nối tuần tự."""
    n = len(lanes)
    node_w = lane_w - 0.8
    lh = 0.17 * fs / 9
    # chiều cao từng nút
    hs = []
    for _, t in steps:
        k = len(textwrap.wrap(t, wrap)) or 1
        hs.append(0.34 + k * lh)
    gap = 0.42
    top = 1.25
    total_h = top + 0.55 + sum(hs) + gap * (len(steps)) + 0.75
    cv = Canvas(lane_w * n + 0.2, total_h)
    ax = cv.ax
    x0 = 0.1
    cv.text(cv.w / 2, 0.35, title, fontsize=fs + 3, fontweight='bold')
    for i, name in enumerate(lanes):
        cv.rect(x0 + i * lane_w, 0.75, lane_w, total_h - 0.85, fc='white', lw=1.2, z=0)
        cv.rect(x0 + i * lane_w, 0.75, lane_w, 0.34, fc='white', lw=1.2, z=1)
        cv.text(x0 + i * lane_w + lane_w / 2, 0.92, name, fontsize=fs, fontweight='bold')
    cxl = [x0 + i * lane_w + lane_w / 2 for i in range(n)]
    y = top + 0.15
    # nút bắt đầu
    sx, sy = cxl[steps[0][0]], y + 0.15
    ax.add_patch(Circle((sx, sy), 0.15, fc='black', ec='black', zorder=4))
    y += 0.55
    pos = []
    for (ln, t), h in zip(steps, hs):
        w = node_w
        x = cxl[ln] - w / 2
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0,rounding_size=0.14', fc=CYAN, ec='black', lw=1.0, zorder=4))
        cv.text(cxl[ln], y + h / 2, '\n'.join(textwrap.wrap(t, wrap)), fontsize=fs, zorder=5, linespacing=1.1)
        pos.append((ln, x, y, w, h))
        y += h + gap

    def arr(p0, p1):
        ax.annotate('', xy=p1, xytext=p0, zorder=3, arrowprops=dict(arrowstyle='-|>,head_width=0.14,head_length=0.22',
                                                                     fc='black', ec='black', lw=1.0, shrinkA=0, shrinkB=0))
    # mũi tên từ nút bắt đầu
    ln, x, yy, w, h = pos[0]
    arr((sx, sy + 0.15), (cxl[ln], yy))
    for (l1, x1, y1, w1, h1), (l2, x2, y2, w2, h2) in zip(pos, pos[1:]):
        if l1 == l2:
            arr((cxl[l1], y1 + h1), (cxl[l2], y2))
        else:
            side = x1 + w1 if l2 > l1 else x1
            ym = y1 + h1 / 2
            cv.line([(side, ym), (cxl[l2], ym)], lw=1.0, z=3)
            arr((cxl[l2], ym), (cxl[l2], y2))
    # nút kết thúc
    l, x, yy, w, h = pos[-1]
    ey = yy + h + 0.42
    arr((cxl[l], yy + h), (cxl[l], ey - 0.17))
    ax.add_patch(Circle((cxl[l], ey), 0.17, fc='white', ec='black', lw=1.3, zorder=4))
    ax.add_patch(Circle((cxl[l], ey), 0.1, fc='black', ec='black', zorder=5))
    cv.save(fname)


# ---------------------------------------------------------------------------- khối kiến trúc
def block(cv, x, y, w, title, rows, fs=8, row_h=0.32, hdr_h=0.5, fc=GREEN, ec=GREEN_E):
    """Khối: tiêu đề nền trắng, các hàng chức năng nền xanh lá. Trả về (x, y, w, h)."""
    cv.rect(x, y, w, hdr_h, fc='white', z=3)
    cv.text(x + w / 2, y + hdr_h / 2, title, fontsize=fs, z=5, linespacing=1.05)
    hh = hdr_h
    for r in rows:
        k = len(textwrap.wrap(r, int(w * 13))) or 1
        rh = max(row_h, 0.17 * k + 0.12)
        cv.rect(x, y + hh, w, rh, fc=fc, ec=ec, z=3)
        cv.text(x + 0.07, y + hh + rh / 2, '\n'.join(textwrap.wrap(r, int(w * 13))), ha='left', fontsize=fs - 0.3, z=5, linespacing=1.05)
        hh += rh
    return (x, y, w, hh)
