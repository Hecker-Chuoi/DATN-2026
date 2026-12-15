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

W, H = 1300, 900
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
dev = block(30, 30, 360, 'Lập trình viên', ['git push main hoặc mở pull request'])
gh = block(30, 150, 360, 'GitHub Actions (ci-cd.yml)',
           ['Test backend: mvn verify, JDK 21', 'Lint và build frontend: npm ci, lint, build',
            'Build và đẩy 7 ảnh Docker, thẻ là 7 ký tự đầu của git SHA', 'Gửi gói cấu hình qua SSH và gọi deploy.sh',
            'Báo kết quả về Discord'])
line([(210, dev[1] + dev[3]), (210, 150)], True)
hub = block(30, 520, 360, 'Docker Hub', ['7 kho datn-*: api-gateway, identity, work, workspace, notification, ai-service, frontend'])
line([(110, gh[1] + gh[3]), (110, 520)], True)
text(122, 490, 'docker push', 14)
dc = block(30, 720, 360, 'Discord',
           ['Kết quả deploy; cảnh báo từ máy chủ và từ uptime.yml (kiểm tra bên ngoài)'])
# phải: máy chủ
rect(470, 30, 800, 850, PALE, GREEN_E, 2)
text(490, 58, 'AWS EC2 m7i-flex.large (2 vCPU, 8 GB), Kubernetes k3s một nút', 15, True)
block(490, 85, 370, 'Traefik Ingress (HTTPS)',
      ["cert-manager cấp chứng chỉ Let's Encrypt", 'app.<tên miền> vào frontend', 'sso.<tên miền> vào Keycloak',
       'pgadmin.<tên miền> vào pgAdmin'])
block(890, 85, 360, 'deploy.sh (người dùng deployer)',
      ['Khóa SSH giới hạn bằng command=', 'kubectl apply, chờ rolling update', 'Kiểm tra sức khỏe, lỗi thì quay về bản trước',
       'Giữ 5 bản phát hành'])
block(490, 350, 760, 'Nhóm ứng dụng (Deployment, có probe sức khỏe)',
      ['2 bản sao: frontend, api-gateway, identity, work', '1 bản sao: workspace, notification, ai-service'])
block(490, 510, 760, 'Nhóm hạ tầng (StatefulSet, Deployment, volume riêng)',
      ['PostgreSQL 15, Apache Kafka 3.8.0, Redis 7, MinIO', 'Keycloak 24.0.1, Mailpit, pgAdmin'])
block(490, 670, 760, 'Vận hành',
      ['CronJob sao lưu PostgreSQL lúc 02:00 hằng ngày', 'monitor.sh chạy 5 phút một lần: đĩa, RAM, pod, bản sao lưu, chứng chỉ'])
text(870, 850, 'NetworkPolicy giới hạn kết nối giữa các pod; PodDisruptionBudget cho các dịch vụ chạy 2 bản', 13, fill='#444', anchor='mm')
# nối
line([(390, 290), (470, 290)], True)
text(430, 272, 'SSH', 14, anchor='mm')
line([(390, 570), (470, 570)], True)
text(430, 552, 'pull', 14, anchor='mm')
line([(470, 760), (390, 760)], True)
text(430, 742, 'cảnh báo', 14, anchor='mm')
im.save(os.path.join(OUT, 'cicd_trien_khai.png'))
print('ok cicd_trien_khai.png')
