# -*- coding: utf-8 -*-
"""Sơ đồ Chương 4 bằng PIL: Hình 4.1 (CI/CD + máy chủ triển khai) -> docs/report/img/cicd_trien_khai.png
Cùng phong cách khối của diagram_lib.block (tiêu đề nền trắng, hàng chức năng nền xanh lá).
Chạy: python -X utf8 gen_diagrams_ch4.py
"""
import os, textwrap
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img'))
S = 2  # hệ số phóng
F = lambda n, b=False: ImageFont.truetype(r'C:\Windows\Fonts\arialbd.ttf' if b else r'C:\Windows\Fonts\arial.ttf', n * S)
GREEN, GREEN_E, PALE = '#d5e8d4', '#82b366', '#f3f9ee'

W, H = 1300, 860
im = Image.new('RGB', (W * S, H * S), 'white')
d = ImageDraw.Draw(im)


def rect(x, y, w, h, fc='white', ec='black', lw=2):
    d.rectangle([x * S, y * S, (x + w) * S, (y + h) * S], fill=fc, outline=ec, width=lw)


def text(x, y, t, size=15, bold=False, anchor='lm', fill='black'):
    d.text((x * S, y * S), t, font=F(size, bold), fill=fill, anchor=anchor)


def block(x, y, w, title, rows, fs=14):
    rect(x, y, w, 44)
    text(x + w / 2, y + 22, title, fs, True, 'mm')
    h = 44
    for r in rows:
        lines = textwrap.wrap(r, int(w / (fs * 0.55)))
        rh = 14 + 20 * len(lines)
        rect(x, y + h, w, rh, GREEN, GREEN_E, 2)
        for i, ln in enumerate(lines):
            text(x + 8, y + h + 7 + 10 + 20 * i, ln, fs - 1)
        h += rh
    return x, y, w, h


def line(pts, arrow=False):
    d.line([(px * S, py * S) for px, py in pts], fill='black', width=2 * S // 2 + 1)
    if arrow:
        (x0, y0), (x1, y1) = pts[-2], pts[-1]
        if x1 != x0:
            s = 1 if x1 > x0 else -1
            d.polygon([(x1 * S, y1 * S), ((x1 - 12 * s) * S, (y1 - 6) * S), ((x1 - 12 * s) * S, (y1 + 6) * S)], fill='black')
        else:
            s = 1 if y1 > y0 else -1
            d.polygon([(x1 * S, y1 * S), ((x1 - 6) * S, (y1 - 12 * s) * S), ((x1 + 6) * S, (y1 - 12 * s) * S)], fill='black')


# trái
dev = block(30, 30, 280, 'Lập trình viên', ['git push main hoặc mở pull request'])
gh = block(30, 170, 360, 'GitHub Actions (ci-cd.yml)',
           ['Test backend: mvn verify, JDK 21', 'Lint và build frontend: npm ci, lint, build',
            'Build và đẩy 7 ảnh Docker, thẻ là 7 ký tự đầu của git SHA', 'Gửi gói cấu hình qua SSH và gọi deploy.sh'])
line([(170, dev[1] + dev[3]), (170, 170)], True)
hub = block(30, 560, 360, 'Docker Hub', ['7 kho datn-*: api-gateway, identity, work, workspace, notification, ai-service, frontend'])
line([(110, gh[1] + gh[3]), (110, 560)], True)
text(122, 520, 'docker push', 14)
# phải: máy chủ
rect(470, 30, 800, 800, PALE, GREEN_E, 2)
text(490, 58, 'AWS EC2 t3.large (2 vCPU, 8 GB), Docker Compose, project "datn"', 15, True)
block(490, 90, 350, "Nginx (HTTPS, Let's Encrypt)", ['app.<tên miền> chuyển vào frontend :3000', 'sso.<tên miền> chuyển vào Keycloak :8080'])
block(880, 90, 370, 'deploy.sh (người dùng deployer)',
      ['Lệnh: deploy <tag>, rollback, check', 'Khóa SSH giới hạn bằng command=', 'docker compose pull rồi up -d --wait',
       'Kiểm tra sức khỏe, giữ 5 bản phát hành'])
block(490, 400, 760, 'Nhóm ứng dụng (7 container)',
      ['frontend (Nginx) chuyển yêu cầu vào api-gateway', 'api-gateway định tuyến tới identity, work, workspace, notification, ai-service'])
block(490, 590, 760, 'Nhóm hạ tầng (6 container)',
      ['PostgreSQL 15, Keycloak 24.0.1, Apache Kafka 3.8.0', 'Redis 7, MinIO, Mailpit'])
text(870, 780, 'Mỗi container có kiểm tra tình trạng, thứ tự khởi động depends_on và giới hạn bộ nhớ', 13, fill='#444', anchor='mm')
# nối
line([(390, 300), (470, 300)], True)
text(430, 282, 'SSH', 14, anchor='mm')
line([(390, 640), (470, 640)], True)
text(430, 622, 'pull', 14, anchor='mm')
im = im.crop((0, 0, W * S, H * S)).resize((W * 2 - 400, H * 2 - 200)) if False else im
im.save(os.path.join(OUT, 'cicd_trien_khai.png'))
print('ok cicd_trien_khai.png')
