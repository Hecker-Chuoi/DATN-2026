# -*- coding: utf-8 -*-
"""Vẽ các biểu đồ Use Case (chuẩn UML) cho báo cáo -> docs/report/img/uc_*.png

Chạy:  python -X utf8 gen_usecase.py      (cần: pip install matplotlib)
Mỗi sơ đồ khai báo bằng tay toạ độ (cột, hàng) của Use Case để dễ chỉnh bố cục.
Quan hệ:  a = liên kết (nét liền), i = include, e = extend (nét đứt, nhãn «...»),
          g = kế thừa (mũi tên rỗng).
"""
import os, textwrap, math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, Rectangle, Circle

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img'))
COLW, ROWH = 3.6, 1.45      # khoảng cách cột / hàng (inch)
EW, EH = 2.65, 1.12         # ellipse
FONT = 11.5
BOX = '#cfeaf9'


def clip(cx, cy, tx, ty, a=None, b=None):
    """Điểm trên biên ellipse tâm (cx,cy) theo hướng tới (tx,ty)."""
    a = a or EW / 2
    b = b or EH / 2
    dx, dy = tx - cx, ty - cy
    k = math.sqrt((dx / a) ** 2 + (dy / b) ** 2) or 1
    return cx + dx / k, cy + dy / k


def stick(ax, x, y, label):
    ax.add_patch(Circle((x, y - 0.46), 0.17, fc='#9fd8f5', ec='black', lw=1.4, zorder=4))
    ax.plot([x, x], [y - 0.29, y + 0.12], c='black', lw=1.4, zorder=4)
    ax.plot([x - 0.3, x + 0.3], [y - 0.17, y - 0.17], c='black', lw=1.4, zorder=4)
    ax.plot([x, x - 0.26], [y + 0.12, y + 0.52], c='black', lw=1.4, zorder=4)
    ax.plot([x, x + 0.26], [y + 0.12, y + 0.52], c='black', lw=1.4, zorder=4)
    ax.text(x, y + 0.66, label, ha='center', va='top', fontsize=FONT - 1, zorder=4, linespacing=1.15)


def arrow(ax, p0, p1, kind):
    if kind == 'a':
        ax.plot([p0[0], p1[0]], [p0[1], p1[1]], c='black', lw=1.1, zorder=2)
        return
    if kind == 'g':
        ax.annotate('', xy=p1, xytext=p0, zorder=3, arrowprops=dict(
            arrowstyle='-|>,head_width=0.3,head_length=0.55', fc='white', ec='black', lw=1.2, shrinkA=0, shrinkB=0))
        return
    ax.annotate('', xy=p1, xytext=p0, zorder=3, arrowprops=dict(
        arrowstyle='->,head_width=0.28,head_length=0.55', ls=(0, (4, 3)), color='black', lw=1.1,
        shrinkA=0, shrinkB=0))
    mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
    ax.text(mx, my, '«include»' if kind == 'i' else '«extend»', ha='center', va='center',
            fontsize=FONT - 3.5, style='italic', zorder=5, bbox=dict(fc=BOX, ec='none', pad=0.8))


def draw(fname, title, actors, ucs, edges, wrap=17, colw=None):
    """actors: id -> (side 'L'|'R', hàng, nhãn[, lệch_x]); ucs: id -> (cột, hàng, nhãn)."""
    cw = colw or COLW
    P = {k: (c * cw, r * ROWH) for k, (c, r, _) in ucs.items()}
    xs = [p[0] for p in P.values()]
    ys = [p[1] for p in P.values()]
    bx0, bx1 = min(xs) - EW / 2 - 0.45, max(xs) + EW / 2 + 0.45
    by0, by1 = min(ys) - EH / 2 - 0.95, max(ys) + EH / 2 + 0.45
    A = {}
    for k, v in actors.items():
        side, row, lab = v[:3]
        off = v[3] if len(v) > 3 else 0
        A[k] = ((bx0 - 1.25 - off) if side == 'L' else (bx1 + 1.25 + off), row * ROWH, lab)
    x0 = min([bx0] + [a[0] for a in A.values()]) - 0.9
    x1 = max([bx1] + [a[0] for a in A.values()]) + 0.9
    ytop = min(by0, min(a[1] for a in A.values()) - 0.9)
    ybot = max(by1, max(a[1] for a in A.values()) + 1.6)
    fig, ax = plt.subplots(figsize=(x1 - x0, ybot - ytop))
    ax.set_xlim(x0, x1)
    ax.set_ylim(ybot, ytop)
    ax.axis('off')
    ax.add_patch(Rectangle((bx0, by0), bx1 - bx0, by1 - by0, fc=BOX, ec='black', lw=1.5, zorder=0))
    ax.text((bx0 + bx1) / 2, by0 + 0.4, title, ha='center', va='center', fontsize=FONT + 1.5, fontweight='bold')
    for k, (c, r, t) in ucs.items():
        x, y = P[k]
        ax.add_patch(Ellipse((x, y), EW, EH, fc='white', ec='black', lw=1.3, zorder=3))
        ax.text(x, y, '\n'.join(textwrap.wrap(t, wrap)), ha='center', va='center', fontsize=FONT, zorder=4,
                linespacing=1.1)
    for k, (x, y, lab) in A.items():
        stick(ax, x, y, lab)
    for a, b, kind in edges:
        if a in A:
            ax_, ay_, _ = A[a]
            bx_, by_ = P[b]
            p1 = (bx_ - EW / 2, by_) if ax_ < bx0 else (bx_ + EW / 2, by_)
            p0 = (ax_ + (0.32 if ax_ < bx0 else -0.32), ay_ - 0.17)
        elif b in A:
            ax_, ay_ = P[a]
            bx_, by_, _ = A[b]
            p0 = (ax_ - EW / 2, ay_) if bx_ < bx0 else (ax_ + EW / 2, ay_)
            p1 = (bx_ + (0.32 if bx_ < bx0 else -0.32), by_ - 0.17)
        else:
            (x0_, y0_), (x1_, y1_) = P[a], P[b]
            p0 = clip(x0_, y0_, x1_, y1_)
            p1 = clip(x1_, y1_, x0_, y0_)
        arrow(ax, p0, p1, kind)
    fig.savefig(os.path.join(OUT, fname), dpi=200, bbox_inches='tight', facecolor='white')
    plt.close(fig)
    print('ok', fname)


# ---------------------------------------------------------------------------------------
def uc01():
    draw('uc01_dang_ky.png', 'Đăng ký, xác thực thư điện tử',
         {'KV': ('L', 2.6, 'Khách vãng lai'), 'MAIL': ('R', 2.0, 'Hệ thống\nthư điện tử')},
         {'a': (0, 1, 'Đăng ký tài khoản'), 'b': (1, 0, 'Kiểm tra dữ liệu hợp lệ'),
          'c': (1, 1, 'Kiểm tra tên đăng nhập, thư chưa dùng'), 'd': (1, 2, 'Gửi thư xác thực'),
          'e': (0, 4, 'Xác thực thư điện tử'), 'f': (1, 4, 'Kiểm tra mã còn hiệu lực'),
          'g': (0, 5.6, 'Gửi lại thư xác thực')},
         [('KV', 'a', 'a'), ('KV', 'e', 'a'), ('d', 'MAIL', 'a'), ('a', 'b', 'i'), ('a', 'c', 'i'),
          ('a', 'd', 'i'), ('e', 'f', 'i'), ('g', 'e', 'e')])


def uc02():
    draw('uc02_dang_nhap.png', 'Đăng nhập, quên và đặt lại mật khẩu',
         {'KV': ('L', 4.2, 'Khách vãng lai'), 'KC': ('R', 2.6, 'Máy chủ định danh\nKeycloak'),
          'GG': ('R', 6.4, 'Google')},
         {'f': (0, 0.6, 'Quên mật khẩu'), 'g': (1, 0.6, 'Gửi liên kết đặt lại mật khẩu'),
          'h': (1, 2.0, 'Đặt lại mật khẩu'),
          'a': (0, 5.0, 'Đăng nhập'), 'b': (1, 3.6, 'Xác thực với máy chủ định danh'),
          'c': (1, 5.0, 'Kiểm tra tài khoản đã xác thực thư'), 'd': (1, 6.4, 'Đăng nhập bằng Google'),
          'e': (0, 6.8, 'Gia hạn phiên đăng nhập')},
         [('KV', 'a', 'a'), ('KV', 'f', 'a'), ('KV', 'h', 'a'), ('b', 'KC', 'a'), ('h', 'KC', 'a'),
          ('d', 'GG', 'a'), ('a', 'b', 'i'), ('a', 'c', 'i'), ('d', 'a', 'e'), ('e', 'a', 'e'),
          ('f', 'g', 'i')])


def uc06():
    draw('uc06_tao_du_an.png', 'Tạo và cấu hình dự án',
         {'TV': ('L', 2.0, 'Thành viên\nkhông gian'), 'QT': ('L', 9.2, 'Quản trị viên\ndự án')},
         {'a': (0, 2, 'Tạo dự án'), 'b': (1, 0.8, 'Tạo dự án trống'), 'c': (1, 3.2, 'Tạo dự án từ mẫu'),
          'f': (2, 0.6, 'Tùy chỉnh nhanh trước khi tạo'), 'd': (2, 1.8, 'Xem trước mẫu'),
          'e': (2, 3.0, 'Kiểm tra toàn vẹn mẫu'), 'g': (2, 4.2, 'Nhân bản dự án và dời mốc thời gian'),
          'h': (2, 5.4, 'Kiểm tra toàn vẹn kết quả'),
          'i': (0, 6.4, 'Quản lý loại công việc'), 'j': (0, 7.8, 'Quản lý trạng thái'),
          'k': (0, 9.2, 'Quản lý quy trình và bước chuyển'), 'l': (1, 7.8, 'Kiểm tra ràng buộc cấu hình')},
         [('TV', 'a', 'a'), ('QT', 'i', 'a'), ('QT', 'j', 'a'), ('QT', 'k', 'a'),
          ('b', 'a', 'g'), ('c', 'a', 'g'), ('c', 'd', 'i'), ('c', 'e', 'i'), ('c', 'g', 'i'),
          ('c', 'h', 'i'), ('f', 'c', 'e'), ('i', 'l', 'i'), ('j', 'l', 'i'), ('k', 'l', 'i')])


def uc08():
    draw('uc08_tao_cong_viec.png', 'Tạo, chỉnh sửa và giao công việc',
         {'TV': ('L', 5.2, 'Thành viên dự án'), 'HT': ('R', 10.0, 'Hệ thống\nthông báo')},
         {'a': (0, 1, 'Tạo công việc'), 'b': (1, 0, 'Kiểm tra quyền và quan hệ cha–con ba tầng'),
          'c': (1, 1.4, 'Cấp mã, ghi nhật ký'), 'd': (1, 2.8, 'Tạo công việc con'),
          'e': (0, 5.2, 'Chỉnh sửa công việc'), 'f': (1, 4.6, 'Ghi nhật ký từng trường thay đổi'),
          'g': (1, 6.0, 'Báo xung đột chỉnh sửa'), 'm': (0, 6.8, 'Kéo thả đổi thứ tự'),
          'h': (0, 9.0, 'Giao công việc'), 'i': (1, 7.8, 'Kiểm tra người được giao thuộc dự án'),
          'j': (1, 9.2, 'Ghi lịch sử người thực hiện'), 'k': (1, 10.6, 'Gửi thông báo được giao việc'),
          'l': (0, 10.8, 'Hủy giao công việc')},
         [('TV', 'a', 'a'), ('TV', 'e', 'a'), ('TV', 'h', 'a'), ('k', 'HT', 'a'),
          ('a', 'b', 'i'), ('a', 'c', 'i'), ('d', 'a', 'e'), ('e', 'f', 'i'), ('g', 'e', 'e'),
          ('m', 'e', 'e'), ('h', 'i', 'i'), ('h', 'j', 'i'), ('h', 'k', 'i'), ('l', 'h', 'e')])


def uc09():
    draw('uc09_lien_ket.png', 'Liên kết công việc',
         {'TV': ('L', 4.0, 'Thành viên dự án')},
         {'a': (0, 3, 'Thêm liên kết công việc'), 'b': (1, 0.6, 'Kiểm tra điều kiện hợp lệ của liên kết'),
          'c': (1, 2.0, 'Ghi nhật ký ở cả hai công việc'), 'd': (1, 3.6, 'Kiểm tra vòng lặp phụ thuộc'),
          'e': (1, 5.0, 'Báo người thực hiện việc bị chặn'),
          'f': (1, 6.6, 'Hoàn thành việc nguồn khi liên kết trùng lặp'),
          'g': (2, 6.6, 'Chuyển trạng thái và xác nhận hoàn thành (UC10)'),
          'h': (0, 0.2, 'Xem liên kết hai chiều'), 'i': (0, 7.8, 'Gỡ liên kết')},
         [('TV', 'a', 'a'), ('TV', 'h', 'a'), ('TV', 'i', 'a'), ('a', 'b', 'i'), ('a', 'c', 'i'),
          ('d', 'a', 'e'), ('e', 'a', 'e'), ('f', 'a', 'e'), ('f', 'g', 'i')])


def uc10():
    draw('uc10_chuyen_trang_thai.png', 'Chuyển trạng thái và xác nhận hoàn thành',
         {'TV': ('L', 4.2, 'Thành viên dự án'), 'QT': ('L', 10.6, 'Quản trị viên\ndự án'),
          'HT': ('R', 11.4, 'Hệ thống\nthông báo')},
         {'a': (0, 2.5, 'Chuyển trạng thái'), 'b': (1, 0.5, 'Xem bước chuyển hợp lệ'),
          'c': (1, 1.8, 'Kiểm tra điều kiện chuyển trạng thái'),
          'd': (1, 3.2, 'Chạy việc tự động, lan truyền lên việc cha'),
          'e': (1, 4.5, 'Ghi sổ đóng góp'),
          'f': (0, 5.6, 'Gửi yêu cầu Tạm hoàn thành'), 'g': (0, 7.2, 'Rút lại yêu cầu'),
          'h': (0, 9.6, 'Xác nhận hoàn thành'), 'i': (0, 11.8, 'Từ chối hoàn thành'),
          'j': (1, 8.6, 'Chạy lại bước chuyển đã lưu'), 'k': (1, 11.4, 'Gửi thông báo kết quả')},
         [('TV', 'a', 'a'), ('TV', 'g', 'a'), ('QT', 'h', 'a'), ('QT', 'i', 'a'), ('k', 'HT', 'a'),
          ('a', 'b', 'i'), ('a', 'c', 'i'), ('a', 'd', 'i'), ('a', 'e', 'i'), ('f', 'a', 'e'),
          ('h', 'j', 'i'), ('h', 'k', 'i'), ('i', 'k', 'i'), ('g', 'f', 'e')])


def uc13():
    draw('uc13_bang_tien_do.png', 'Bảng tiến độ và báo cáo tiến độ',
         {'TV': ('L', 7.0, 'Thành viên dự án')},
         {'e': (0, 5.75, 'Xem báo cáo tiến độ'), 'f': (1, 1.6, 'Chọn giai đoạn hoặc toàn bộ quá trình'),
          'g': (1, 2.9, 'Biểu đồ tiến độ giai đoạn'), 'h': (1, 4.2, 'Biểu đồ năng suất làm việc'),
          'i': (1, 5.5, 'Biểu đồ luồng trạng thái'), 'j': (1, 7.3, 'Xem đóng góp theo thành viên'),
          'k': (1, 8.6, 'Đọc bản chụp lưu lúc đóng'), 'l': (1, 9.9, 'Phát lại nhật ký thay đổi'),
          'a': (0, 12.2, 'Xem bảng tiến độ'), 'b': (1, 11.2, 'Lọc và chia phân làn'), 'c': (1, 12.6, 'Kéo thẻ'),
          'd': (2, 12.6, 'Chuyển trạng thái (UC10)')},
         [('TV', 'a', 'a'), ('TV', 'e', 'a'), ('b', 'a', 'e'), ('c', 'a', 'e'), ('c', 'd', 'i'),
          ('e', 'f', 'i'), ('e', 'g', 'i'), ('e', 'h', 'i'), ('e', 'i', 'i'), ('j', 'e', 'e'),
          ('k', 'e', 'e'), ('l', 'e', 'e')], colw=4.6)


def uc14():
    draw('uc14_thong_bao.png', 'Nhận thông báo',
         {'ND': ('L', 2.6, 'Người dùng'), 'HT': ('R', 9.6, 'Hệ thống\ntự động')},
         {'a': (0, 0.4, 'Xem thông báo trên chuông'), 'c': (0, 1.8, 'Đánh dấu đã đọc'),
          'd': (0, 3.2, 'Lọc theo nhóm, đọc tất cả'), 'e': (0, 4.6, 'Xóa và hoàn tác thông báo'),
          'f': (0, 6.2, 'Cài đặt thông báo'), 'b': (1, 0.4, 'Nhận thông báo thời gian thực'),
          'g': (1, 6.2, 'Tắt tiếng dự án'),
          'i': (1, 8.0, 'Nhắc hạn lúc 08:00'), 'h': (1, 9.6, 'Phát sinh và lưu thông báo'),
          'j': (1, 11.2, 'Gửi thư điện tử')},
         [('ND', 'a', 'a'), ('ND', 'c', 'a'), ('ND', 'd', 'a'), ('ND', 'e', 'a'), ('ND', 'f', 'a'),
          ('HT', 'i', 'a'), ('HT', 'h', 'a'), ('a', 'b', 'i'), ('i', 'h', 'i'), ('j', 'h', 'e'),
          ('g', 'f', 'e')])


def uc15():
    draw('uc15_github.png', 'Tích hợp GitHub',
         {'QT': ('L', 2.6, 'Quản trị viên\ndự án'), 'LT': ('L', 6.8, 'Lập trình viên'),
          'GH': ('R', 3.6, 'GitHub')},
         {'a': (0, 1.5, 'Kết nối GitHub'), 'b': (1, 0, 'Cấp quyền OAuth, lưu token mã hóa'),
          'c': (1, 1.4, 'Chọn kho, nhánh và tùy chọn tự động'), 'd': (1, 2.8, 'Đồng bộ Issue'),
          'e': (0, 4.0, 'Ngắt kết nối'),
          'f': (0, 6.8, 'Gắn yêu cầu hợp nhất vào công việc'), 'g': (1, 5.0, 'Xác thực chữ ký sự kiện'),
          'h': (1, 6.8, 'Chuyển sang đang xem xét'), 'i': (1, 8.4, 'Hoàn thành công việc khi gộp'),
          'j': (2, 8.4, 'Chuyển trạng thái và xác nhận hoàn thành (UC10)'),
          'k': (2, 10.0, 'Đóng Issue khi công việc hoàn thành')},
         [('QT', 'a', 'a'), ('QT', 'e', 'a'), ('LT', 'f', 'a'), ('GH', 'b', 'a'), ('GH', 'g', 'a'),
          ('a', 'b', 'i'), ('a', 'c', 'i'), ('d', 'a', 'e'), ('f', 'g', 'i'), ('h', 'f', 'e'),
          ('i', 'f', 'e'), ('i', 'j', 'i'), ('k', 'j', 'e')])


def uc16():
    draw('uc16_tro_ly_ai.png', 'Trò chuyện với trợ lý AI',
         {'TV': ('L', 8.6, 'Thành viên dự án'), 'LLM': ('R', 3.0, 'Mô hình ngôn ngữ\nClaude', 0.6)},
         {'a': (0, 3, 'Gửi câu hỏi cho trợ lý'), 'b': (1, 0.6, 'Kiểm tra hạn mức ngày'),
          'c': (1, 1.9, 'Nạp ngữ cảnh trang và bộ nhớ'), 'd': (1, 4.3, 'Tra cứu dữ liệu dự án'),
          'e': (1, 5.6, 'Thực hiện thao tác ghi'), 'f': (2, 5.6, 'Duyệt thẻ xác nhận thao tác'),
          'g': (1, 6.9, 'Trả lời câu hỏi ngược của trợ lý'),
          'h': (0, 7.6, 'Quản lý bộ nhớ của trợ lý'), 'i': (0, 9.0, 'Cài đặt trợ lý'),
          'j': (0, 10.4, 'Quản lý hội thoại')},
         [('TV', 'a', 'a'), ('TV', 'h', 'a'), ('TV', 'i', 'a'), ('TV', 'j', 'a'), ('a', 'LLM', 'a'),
          ('a', 'b', 'i'), ('a', 'c', 'i'), ('d', 'a', 'e'), ('e', 'a', 'e'), ('e', 'f', 'i'),
          ('g', 'a', 'e')])


# ------------------------------------------------------------------------------- tổng quan
def overview():
    """Sơ đồ tổng quan: một cột Use Case, actor hai bên. Đơn vị hàng RS (inch)."""
    RS = 1.55
    ew, eh = 4.7, 0.9
    UC = [('UC04', 'Quản lý người dùng hệ thống'), ('UC01', 'Đăng ký, xác thực thư điện tử'),
          ('UC02', 'Đăng nhập, quên và đặt lại mật khẩu'), ('UC03', 'Xem hồ sơ cá nhân'),
          ('UC14', 'Nhận thông báo'),
          ('UC05', 'Quản lý không gian làm việc, thành viên và lời mời'), ('UC06', 'Tạo và cấu hình dự án'),
          ('UC07', 'Quản lý thành viên và quyền trong dự án'), ('UC12', 'Quản lý giai đoạn'),
          ('UC15', 'Tích hợp GitHub'), ('UC10', 'Chuyển trạng thái và xác nhận hoàn thành'),
          ('UC13', 'Bảng tiến độ và báo cáo tiến độ'), ('UC09', 'Liên kết công việc'),
          ('UC08', 'Tạo, chỉnh sửa và giao công việc'), ('UC11', 'Bình luận, nhắc tên, đính kèm tệp'),
          ('UC16', 'Trò chuyện với trợ lý AI')]
    row = {k: i for i, (k, _) in enumerate(UC)}
    L = {'QTHT': (0.0, 'Quản trị hệ thống'), 'KV': (1.7, 'Khách vãng lai'), 'ND': (3.6, 'Người dùng'),
         'HT': (6.3, 'Hệ thống\ntự động'), 'QTDA': (9.2, 'Quản trị viên\ndự án'),
         'TVDA': (13.0, 'Thành viên\ndự án')}
    R = {'CSH': (2.6, 'Chủ sở hữu\nkhông gian'), 'QTKG': (5.0, 'Quản trị viên\nkhông gian'),
         'TVKG': (7.4, 'Thành viên\nkhông gian')}
    assoc = [('KV', 'UC01'), ('KV', 'UC02'), ('ND', 'UC03'), ('ND', 'UC14'), ('ND', 'UC05'),
             ('QTHT', 'UC04'), ('QTKG', 'UC05'), ('TVKG', 'UC06'), ('QTDA', 'UC06'), ('QTDA', 'UC07'),
             ('QTDA', 'UC12'), ('QTDA', 'UC15'), ('QTDA', 'UC10'), ('TVDA', 'UC08'), ('TVDA', 'UC09'),
             ('TVDA', 'UC10'), ('TVDA', 'UC11'), ('TVDA', 'UC13'), ('TVDA', 'UC16'), ('HT', 'UC14'),
             ('HT', 'UC15')]
    P = {k: (0.0, i * RS) for i, (k, _) in enumerate(UC)}
    bx0, bx1 = -ew / 2 - 0.5, ew / 2 + 0.5
    by0, by1 = -eh / 2 - 0.95, P['UC16'][1] + eh / 2 + 0.5
    ax_l, ax_r = bx0 - 2.4, bx1 + 2.4
    A = {k: (ax_l, r * RS, t) for k, (r, t) in L.items()}
    A.update({k: (ax_r, r * RS, t) for k, (r, t) in R.items()})
    x0, x1 = ax_l - 1.0, ax_r + 1.0
    ytop, ybot = by0 - 0.2, by1 + 1.2
    fig, ax = plt.subplots(figsize=(x1 - x0, ybot - ytop))
    ax.set_xlim(x0, x1)
    ax.set_ylim(ybot, ytop)
    ax.axis('off')
    ax.add_patch(Rectangle((bx0, by0), bx1 - bx0, by1 - by0, fc=BOX, ec='black', lw=1.5, zorder=0))
    ax.text(0, by0 + 0.4, 'Hệ thống quản lý công việc', ha='center', va='center',
            fontsize=FONT + 2, fontweight='bold')
    for k, (x, y) in P.items():
        ax.add_patch(Ellipse((x, y), ew, eh, fc='white', ec='black', lw=1.3, zorder=3))
        ax.text(x, y, '\n'.join(textwrap.wrap(k + '. ' + dict(UC)[k], 37)), ha='center', va='center',
                fontsize=FONT - 0.5, zorder=4, linespacing=1.1)
    for k, (x, y, l) in A.items():
        stick(ax, x, y, l)
    for a_, u in assoc:
        axp, ayp, _ = A[a_]
        ux, uy = P[u]
        p0 = (axp + 0.32, ayp - 0.17) if axp < 0 else (axp - 0.32, ayp - 0.17)
        p1 = (ux - ew / 2, uy) if axp < 0 else (ux + ew / 2, uy)
        ax.plot([p0[0], p1[0]], [p0[1], p1[1]], c='black', lw=1.0, zorder=2)
    # kế thừa giữa các vai trò: Chủ sở hữu -> Quản trị viên không gian -> Thành viên không gian; QTDA -> TVDA
    for c_, p_ in (('CSH', 'QTKG'), ('QTKG', 'TVKG'), ('QTDA', 'TVDA')):
        arrow(ax, (A[c_][0], A[c_][1] + 1.45), (A[p_][0], A[p_][1] - 0.7), 'g')
    p13, p10 = P['UC13'], P['UC10']
    arrow(ax, (p13[0] + 1.2, p13[1] - eh / 2), (p10[0] + 1.2, p10[1] + eh / 2), 'i')
    fig.savefig(os.path.join(OUT, 'uc_tong_quan.png'), dpi=200, bbox_inches='tight', facecolor='white')
    plt.close(fig)
    print('ok uc_tong_quan.png')


if __name__ == '__main__':
    overview()
    for f in (uc01, uc02, uc06, uc08, uc09, uc10, uc13, uc14, uc15, uc16):
        f()
