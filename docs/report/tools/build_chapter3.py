# -*- coding: utf-8 -*-
"""Dựng Chương 3 từ chapter3.template.md:
  - đánh số Hình 3.x / Bảng 3.x tự động theo thứ tự xuất hiện
  - sinh bảng tổng hợp thực thể từ entities.json
  - ghi docs/report/main/04_CHUONG_3_DAC_TA_PHAN_TICH_THIET_KE.md
  - cập nhật danh mục hình, bảng ở 01_PHAN_MO_DAU.md và mục lục 00_MUC_LUC.md
Chạy: python -X utf8 extract_entities.py && python -X utf8 build_chapter3.py
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
MAIN = os.path.normpath(os.path.join(HERE, '..', 'main'))
TEMPLATE = os.path.join(HERE, 'chapter3.template.md')
OUT_MD = os.path.join(MAIN, '04_CHUONG_3_DAC_TA_PHAN_TICH_THIET_KE.md')

DESC = {
    'users': 'Tài khoản người dùng: mã Keycloak, tên đăng nhập, thư điện tử, họ tên, vai trò và trạng thái (chờ xác thực, hoạt động).',
    'user_roles': 'Bảng phụ lưu các vai trò cục bộ của người dùng (nhiều vai trò cho một tài khoản), phản chiếu vai trò trong Keycloak.',
    'verification_tokens': 'Mã dùng một lần để xác thực thư điện tử và đặt lại mật khẩu, kèm thời hạn và thời điểm đã dùng.',
    'workspaces': 'Không gian làm việc: tên, đường dẫn định danh, mô tả, ảnh, thời điểm xóa mềm.',
    'workspace_members': 'Thành viên của không gian làm việc và vai trò (Chủ sở hữu, Quản trị viên, Thành viên, Khách).',
    'workspace_invitations': 'Lời mời vào không gian làm việc và trạng thái (chờ, chấp nhận, từ chối, hủy).',
    'projects': 'Dự án (và dự án mẫu): tên, mã, trưởng dự án, loại dự án, ngày bắt đầu và kết thúc, cờ mẫu.',
    'project_roles': 'Vai trò của dự án (mặc định gồm Quản trị viên, Thành viên, Người xem).',
    'permission_scheme_entries': 'Bảng quyền: vai trò dự án nào được cấp khóa quyền nào.',
    'role_assignments': 'Phân vai: người dùng giữ vai trò nào trong dự án.',
    'invitations': 'Lời mời tham gia dự án kèm vai trò dự án và trạng thái.',
    'work_item_types': 'Loại công việc của dự án, mức phân cấp (1, 0, -1) và cờ công việc con.',
    'statuses': 'Trạng thái công việc của dự án và nhóm (Cần làm, Đang làm, Hoàn thành).',
    'workflows': 'Quy trình của dự án.',
    'workflow_transitions': 'Bước chuyển giữa hai trạng thái, kèm điều kiện, bộ kiểm tra và việc tự động sau chuyển (JSON).',
    'workflow_schemes': 'Sơ đồ quy trình của dự án.',
    'workflow_scheme_mappings': 'Ánh xạ loại công việc sang quy trình trong sơ đồ quy trình.',
    'work_items': 'Công việc: mã, tiêu đề, loại, trạng thái, công việc cha, giai đoạn, người thực hiện, hạn chót, số phiên bản (khóa lạc quan).',
    'work_item_links': 'Liên kết giữa hai công việc (chặn, gây ra, trùng lặp, liên quan).',
    'work_item_comments': 'Bình luận của công việc, có bình luận cha để lồng nhau.',
    'work_item_attachments': 'Tệp đính kèm của công việc; nội dung ở kho tệp, bảng chỉ giữ đường dẫn.',
    'work_item_changelogs': 'Nhật ký thay đổi từng trường của công việc (chỉ thêm).',
    'labels': 'Nhãn của dự án.',
    'work_item_label_maps': 'Bảng trung gian nối công việc và nhãn.',
    'components': 'Thành phần của dự án (dữ liệu nạp từ dự án mẫu, chưa có giao diện quản lý riêng).',
    'work_item_component_maps': 'Bảng trung gian nối công việc và thành phần.',
    'versions': 'Phiên bản phát hành của dự án (dữ liệu nạp từ dự án mẫu, chưa có giao diện quản lý riêng).',
    'custom_field_definitions': 'Định nghĩa trường tùy chỉnh của dự án (nạp từ dự án mẫu, chưa có giao diện quản lý riêng).',
    'saved_filters': 'Bộ lọc đã lưu của dự án (chưa có giao diện lập trình quản lý).',
    'automation_rules': 'Quy tắc tự động hóa của dự án (dự phòng, chưa có giao diện quản lý).',
    'sprints': 'Giai đoạn của dự án: mục tiêu, trạng thái (dự kiến, đang chạy, đã đóng), ngày bắt đầu và kết thúc.',
    'boards': 'Bảng tiến độ của dự án (theo giai đoạn hoặc liên tục).',
    'board_columns': 'Cột của bảng tiến độ, thứ tự và giới hạn việc đang làm tối thiểu, tối đa.',
    'board_column_statuses': 'Bảng trung gian gán trạng thái vào cột; một trạng thái không thuộc hai cột.',
    'board_swimlanes': 'Phân làn của bảng theo chiến lược (hạng mục lớn, người thực hiện, mức ưu tiên).',
    'sprint_report_snapshots': 'Bản chụp số liệu báo cáo lưu lúc đóng giai đoạn (tổng điểm, số việc, dữ liệu biểu đồ).',
    'sprint_contribution_snapshots': 'Bản chụp đóng góp của từng thành viên lúc đóng giai đoạn.',
    'contribution_ledger_entries': 'Sổ ghi công chỉ thêm: điểm cộng, trừ của từng thành viên theo công việc.',
    'work_item_completion_requests': 'Yêu cầu "Tạm hoàn thành" chờ Quản trị viên dự án xác nhận hoặc từ chối.',
    'project_clones': 'Lịch sử tạo dự án từ mẫu, lưu thành mẫu và nhân bản (kiểu, độ dời ngày, thống kê).',
    'project_github_repos': 'Kho GitHub liên kết với dự án và các tùy chọn tự động.',
    'user_github_tokens': 'Tài khoản GitHub của người dùng; token được mã hóa.',
    'work_item_github_links': 'Liên kết giữa công việc với yêu cầu hợp nhất hoặc Issue của GitHub.',
    'outbox_events': 'Hộp thư sự kiện ghi cùng giao dịch, chờ gửi lên Kafka (Work Service và Workspace Service dùng chung).',
    'notifications': 'Thông báo của người dùng: loại, nhóm, mức độ, cờ cần xử lý, nội dung, khóa chống trùng.',
    'notification_preferences': 'Cài đặt bật tắt thông báo theo nhóm và kênh (ứng dụng, thư điện tử) của từng người.',
    'notification_project_mutes': 'Dự án mà người dùng tắt tiếng thông báo, kèm thời hạn.',
    'ai_conversations': 'Hội thoại giữa người dùng và trợ lý AI.',
    'ai_messages': 'Tin nhắn của hội thoại.',
    'ai_pending_interactions': 'Thẻ xác nhận thao tác ghi hoặc câu hỏi ngược đang chờ người dùng.',
    'ai_usage_logs': 'Nhật ký lượng token sử dụng của từng lượt gọi mô hình.',
    'ai_user_memories': 'Bộ nhớ dài hạn của trợ lý (sở thích, ngữ cảnh, thói quen; phạm vi toàn cục hoặc theo dự án).',
    'ai_user_settings': 'Cài đặt của người dùng với trợ lý: bật tắt bộ nhớ, hạn mức lượt gọi mỗi ngày.',
}
SVC_NAME = {'identity': 'Identity', 'workspace': 'Workspace', 'work': 'Work', 'notification': 'Notification', 'ai': 'AI'}


def entity_rows():
    ent = json.load(open(os.path.join(HERE, 'entities.json'), encoding='utf-8'))
    rows, n = [], 0
    for svc in ('identity', 'workspace', 'work', 'notification', 'ai'):
        for e in ent[svc]:
            n += 1
            assert e['table'] in DESC, 'thiếu mô tả bảng ' + e['table']
            rows.append(f"| {n} | {e['table']} | {SVC_NAME[svc]} | {DESC[e['table']]} |")
    return rows


def main():
    src = open(TEMPLATE, encoding='utf-8').read().replace('\r\n', '\n')
    figs, tabs = {}, {}
    fcap, tcap = [], []
    # lượt 1: đánh số
    for ln in src.split('\n'):
        m = re.match(r'^@@FIG (\w+) \| (.*?) \| (.*)$', ln)
        if m:
            k = m.group(1)
            assert k not in figs, k
            figs[k] = len(figs) + 1
            fcap.append((figs[k], m.group(2)))
        m = re.match(r'^@@TAB (\w+) \| (.*)$', ln)
        if m:
            k = m.group(1)
            assert k not in tabs, k
            tabs[k] = len(tabs) + 1
            tcap.append((tabs[k], m.group(2)))
        if ln.startswith('@@ENTITY_TABLE'):
            tabs['ent'] = len(tabs) + 1
            tcap.append((tabs['ent'], 'Bảng tổng hợp thực thể hệ thống'))
    # lượt 2: thay thế
    out = []
    for ln in src.split('\n'):
        m = re.match(r'^@@FIG (\w+) \| (.*?) \| (.*)$', ln)
        if m:
            n = figs[m.group(1)]
            cap = f'Hình 3.{n}: {m.group(2)}'
            out.append(f'**{cap}**')
            out.append('')
            out.append(f'![{cap}](../img/{m.group(3)})')
            continue
        m = re.match(r'^@@TAB (\w+) \| (.*)$', ln)
        if m:
            out.append(f'**Bảng 3.{tabs[m.group(1)]}: {m.group(2)}**')
            continue
        if ln.startswith('@@ENTITY_TABLE'):
            out.append(f'**Bảng 3.{tabs["ent"]}: Bảng tổng hợp thực thể hệ thống**')
            out.append('')
            out.append('| STT | Tên bảng | Dịch vụ | Mô tả tóm tắt nội dung |')
            out.append('| :-: | :--- | :--- | :--- |')
            out.extend(entity_rows())
            continue
        out.append(ln)
    text = '\n'.join(out)
    text = re.sub(r'\{\{F:(\w+)\}\}', lambda m: f'Hình 3.{figs[m.group(1)]}', text)
    text = re.sub(r'\{\{T:(\w+)\}\}', lambda m: f'Bảng 3.{tabs[m.group(1)]}', text)
    assert '{{' not in text and '@@' not in text
    open(OUT_MD, 'w', encoding='utf-8', newline='\n').write(text)
    print('chương 3:', len(figs), 'hình,', len(tabs), 'bảng')

    # danh mục hình / bảng
    p01 = os.path.join(MAIN, '01_PHAN_MO_DAU.md')
    lines = open(p01, encoding='utf-8').read().replace('\r\n', '\n').split('\n')
    res, done_f, done_t = [], False, False
    for ln in lines:
        if re.match(r'^\| Hình 3\.\d+ \|', ln):
            if not done_f:
                res.extend(f'| Hình 3.{n} | {c} | |' for n, c in fcap)
                done_f = True
            continue
        if re.match(r'^\| Bảng 3\.\d+ \|', ln):
            if not done_t:
                res.extend(f'| Bảng 3.{n} | {c} | |' for n, c in tcap)
                done_t = True
            continue
        res.append(ln)
    s01 = '\n'.join(res).replace('có thể dùng lại Hình 3.21)', f'có thể dùng lại Hình 3.{figs["kientruc"]})')
    s01 = re.sub(r'có thể dùng lại Hình 3\.\d+\)', f'có thể dùng lại Hình 3.{figs["kientruc"]})', s01)
    open(p01, 'w', encoding='utf-8', newline='\n').write(s01)

    # mục lục
    p00 = os.path.join(MAIN, '00_MUC_LUC.md')
    t = open(p00, encoding='utf-8').read().replace('\r\n', '\n')
    heads = re.findall(r'^(#{2,3}) (3\.\d+(?:\.\d+)*\.? .*)$', text, flags=re.M)
    toc = []
    for h, title in heads:
        if h == '##':
            if toc:
                toc.append('')
            toc.append('### ' + title)
        else:
            toc.append('- ' + title)
    toc.append('- Kết luận chương')
    a = t.index('### 3.1. Đặc tả hệ thống')
    b = t.index('---', a)
    t = t[:a] + '\n'.join(toc) + '\n\n' + t[b:]
    open(p00, 'w', encoding='utf-8', newline='\n').write(t)
    print('mục lục chương 3:', len(heads), 'mục')
    return heads


if __name__ == '__main__':
    main()
