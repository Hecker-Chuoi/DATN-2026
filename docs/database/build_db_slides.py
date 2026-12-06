# -*- coding: utf-8 -*-
"""Sinh docs/database/thiet_ke_co_so_du_lieu.html (bộ slide ER) từ docs/report/tools/entities.json.
Chạy: python -X utf8 build_db_slides.py   (chỉ cần thư viện chuẩn)
"""
import json, os, html

HERE = os.path.dirname(os.path.abspath(__file__))
ENT = json.load(open(os.path.join(HERE, '..', 'report', 'tools', 'entities.json'), encoding='utf-8'))
BY = {e['table']: (s, e) for s, es in ENT.items() for e in es}
AUDIT = {'created_at', 'updated_at', 'deleted_at', 'created_by', 'updated_by'}
SVC_COLOR = {'identity': '#6366f1', 'workspace': '#0d9488', 'notification': '#d97706', 'work': '#2563eb', 'ai': '#9333ea'}
SVC_LABEL = {'identity': 'IDENTITY-SERVICE', 'workspace': 'WORKSPACE-SERVICE', 'notification': 'NOTIFICATION-SERVICE',
             'work': 'WORK-SERVICE', 'ai': 'AI-SERVICE'}

BW, HH, RH, GX, GY = 262, 32, 22, 70, 46   # rộng hộp, cao tiêu đề, cao dòng, khoảng cách ngang/dọc


def rows_of(table, fkcols, hide=(), n=12):
    _, e = BY[table]
    seen, pk, fk, rest = set(), [], [], []
    for f in e['fields']:
        c = f['column']
        if c in seen or c in hide:
            continue
        seen.add(c)
        if f['pk'] or c == 'id':
            pk.append(('PK', c, f['sql']))
        elif c in fkcols:
            fk.append(('FK', c, f['sql']))
        elif c not in AUDIT and c != 'version':
            rest.append(('', c, f['sql']))
        elif c == 'version':
            rest.append(('', c, f['sql']))
    allr = pk + fk + rest
    extra = max(0, len(allr) - n)
    return allr[:n], extra


class Box:
    def __init__(s, table, gx, gy, fkcols=(), hide=(), n=12, stub=False):
        s.table, s.gx, s.gy, s.stub = table, gx, gy, stub
        s.rows, s.extra = ([], 0) if stub else rows_of(table, set(fkcols), hide, n)
        s.h = HH + (0 if stub else RH * (len(s.rows) + (1 if s.extra else 0)) + 6)
        s.svc = BY[table][0]
        s.x = s.y = 0

    def row_y(s, col):
        for i, (_, c, _) in enumerate(s.rows):
            if c == col:
                return s.y + HH + RH * i + RH / 2 + 3
        return s.y + HH / 2


def layout(boxes, stack=False):
    if stack:
        ncol = max(b.gx for b in boxes) + 1
        H = 0
        for c in range(ncol):
            y = 40
            for b in sorted([b for b in boxes if b.gx == c], key=lambda b: b.gy):
                b.x, b.y = 30 + c * (BW + GX), y
                y += b.h + GY // 2 + 6
            H = max(H, y)
        return 30 + ncol * (BW + GX) - GX + 30, H - GY // 2
    ncol = max(b.gx for b in boxes) + 1
    nrow = max(b.gy for b in boxes) + 1
    rowh = [max([b.h for b in boxes if b.gy == r] or [0]) for r in range(nrow)]
    ys = [40]
    for r in range(nrow):
        ys.append(ys[-1] + rowh[r] + GY)
    for b in boxes:
        b.x = 30 + b.gx * (BW + GX)
        b.y = ys[b.gy]
    W = 30 + ncol * (BW + GX) - GX + 30
    H = ys[-1] - GY + 30
    return W, H


def esc(t):
    return html.escape(str(t))


def box_svg(b):
    c = SVC_COLOR[b.svc]
    o = []
    o.append(f'<g class="tbl{" stub" if b.stub else ""}">')
    o.append(f'<rect x="{b.x}" y="{b.y}" width="{BW}" height="{b.h}" rx="7" fill="#fff" stroke="{c}" stroke-width="1.6"/>')
    o.append(f'<path d="M{b.x},{b.y+HH} V{b.y+7} a7,7 0 0 1 7,-7 H{b.x+BW-7} a7,7 0 0 1 7,7 V{b.y+HH} Z" fill="{c}"/>')
    o.append(f'<text x="{b.x+BW/2}" y="{b.y+HH/2+5}" text-anchor="middle" class="th">{esc(b.table)}</text>')
    for i, (k, col, typ) in enumerate(b.rows):
        y = b.y + HH + RH * i + 3
        if i % 2:
            o.append(f'<rect x="{b.x+1}" y="{y}" width="{BW-2}" height="{RH}" fill="#f4f6fb"/>')
        if k:
            kc = '#b45309' if k == 'PK' else '#15803d'
            o.append(f'<text x="{b.x+10}" y="{y+15}" class="key" fill="{kc}">{k}</text>')
        cls = 'cn pk' if k == 'PK' else 'cn'
        o.append(f'<text x="{b.x+36}" y="{y+15}" class="{cls}">{esc(col)}</text>')
        o.append(f'<text x="{b.x+BW-10}" y="{y+15}" text-anchor="end" class="ct">{esc(typ)}</text>')
    if b.extra:
        y = b.y + HH + RH * len(b.rows) + 3
        o.append(f'<text x="{b.x+36}" y="{y+15}" class="ct">… và {b.extra} cột khác</text>')
    o.append('</g>')
    return '\n'.join(o)


def many_end(x, y, d):
    """chân chim tại (x,y); d = hướng từ bảng ra ngoài: 'l','r','t','b'."""
    s = 11
    if d == 'l': return f'M{x-s},{y-6} L{x},{y} L{x-s},{y+6} M{x-s},{y} L{x},{y}'
    if d == 'r': return f'M{x+s},{y-6} L{x},{y} L{x+s},{y+6} M{x+s},{y} L{x},{y}'
    if d == 't': return f'M{x-6},{y-s} L{x},{y} L{x+6},{y-s} M{x},{y-s} L{x},{y}'
    return f'M{x-6},{y+s} L{x},{y} L{x+6},{y+s} M{x},{y+s} L{x},{y}'


def one_end(x, y, d):
    s = 10
    if d in 'lr':
        xx = x - s if d == 'l' else x + s
        return f'M{xx},{y-6} L{xx},{y+6}'
    yy = y - s if d == 't' else y + s
    return f'M{x-6},{yy} L{x+6},{yy}'


def edge_svg(boxes, child, col, parent, lane=0):
    """quan hệ 1-N: parent (1) -- child (N), khóa ngoại child.col."""
    bc = next(b for b in boxes if b.table == child)
    bp = next(b for b in boxes if b.table == parent)
    st = 'class="rel"'
    path, deco = '', ''
    cy = bc.row_y(col)
    if bc is bp:  # tự tham chiếu: vòng bên phải
        x0 = bc.x + BW
        y0 = cy
        y1 = bc.y + HH / 2
        path = f'M{x0},{y0} H{x0+34+lane*12} V{y1} H{x0}'
        deco = many_end(x0, y0, 'r') + one_end(x0, y1, 'r')
        return f'<path d="{path}" {st}/><path d="{deco}" class="dec"/>'
    if bc.gx == bp.gx:  # cùng cột: đi dọc
        down = bp.y > bc.y
        xc = bc.x + BW / 2 + lane * 16 - 20
        yc = bc.y + bc.h if down else bc.y
        yp = bp.y if down else bp.y + bp.h
        path = f'M{xc},{yc} V{yp}'
        deco = many_end(xc, yc, 'b' if down else 't') + one_end(xc, yp, 't' if down else 'b')
    elif abs(bc.gx - bp.gx) == 1:  # cột liền kề: nối ngang
        right = bp.gx > bc.gx
        xc = bc.x + BW if right else bc.x
        xp = bp.x if right else bp.x + BW
        yp = bp.y + HH / 2
        xm = (xc + xp) / 2 + lane * 10
        path = f'M{xc},{cy} H{xm} V{yp} H{xp}'
        deco = many_end(xc, cy, 'r' if right else 'l') + one_end(xp, yp, 'l' if right else 'r')
    else:  # cột xa nhau: vòng phía trên
        top = min(bc.y, bp.y) - 14 - lane * 9
        xc = bc.x + BW / 2 + lane * 14
        xp = bp.x + BW / 2 + lane * 14
        path = f'M{xc},{bc.y} V{top} H{xp} V{bp.y}'
        deco = many_end(xc, bc.y, 't') + one_end(xp, bp.y, 't')
    return f'<path d="{path}" {st}/><path d="{deco}" class="dec"/>'


def diagram(frames, specs, rels, stack=False):
    """specs: list of dict(table,gx,gy,[fk,hide,n,stub]); rels: [(child,col,parent[,lane])]; frames: [(label,svc,[tables])]"""
    fkmap = {}
    for r in rels:
        fkmap.setdefault(r[0], set()).add(r[1])
    boxes = [Box(sp['t'], sp['gx'], sp['gy'], fkmap.get(sp['t'], ()), sp.get('hide', ()), sp.get('n', 12), sp.get('stub', False))
             for sp in specs]
    W, H = layout(boxes, stack)
    out = []
    fr_svg = []
    for label, svc, tabs in frames:
        bs = [b for b in boxes if b.table in tabs]
        x0 = min(b.x for b in bs) - 18
        y0 = min(b.y for b in bs) - 34
        x1 = max(b.x + BW for b in bs) + 18
        y1 = max(b.y + b.h for b in bs) + 16
        c = SVC_COLOR[svc]
        fr_svg.append(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="10" fill="{c}" fill-opacity=".07" stroke="{c}" stroke-opacity=".5" stroke-dasharray="5 4"/>'
                      f'<text x="{x0+14}" y="{y0+20}" class="fr" fill="{c}">{esc(label)}</text>')
    out.extend(fr_svg)
    for r in rels:
        out.append(edge_svg(boxes, r[0], r[1], r[2], r[3] if len(r) > 3 else 0))
    for b in boxes:
        out.append(box_svg(b))
    # khung tổng có thể rộng hơn do khung nhóm: nới viewBox
    return f'<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" role="img">' + '\n'.join(out) + '</svg>'


def S(t, gx, gy, **kw):
    d = dict(t=t, gx=gx, gy=gy)
    d.update(kw)
    return d


# --------------------------------------------------------------------------------------- các slide
SLIDES = []

SLIDES.append(dict(
    fig='Hình 3.28', title='Định danh, không gian làm việc và thông báo',
    svg=diagram(
        [('IDENTITY-SERVICE', 'identity', ['users', 'verification_tokens', 'user_roles']),
         ('WORKSPACE-SERVICE', 'workspace', ['workspaces', 'workspace_members', 'workspace_invitations']),
         ('NOTIFICATION-SERVICE', 'notification', ['notifications', 'notification_preferences', 'notification_project_mutes'])],
        [S('verification_tokens', 0, 0), S('users', 1, 0, n=10), S('user_roles', 2, 0),
         S('workspace_members', 0, 1), S('workspaces', 1, 1, n=7), S('workspace_invitations', 2, 1),
         S('notification_preferences', 0, 2), S('notifications', 1, 2, n=10), S('notification_project_mutes', 2, 2)],
        [('verification_tokens', 'user_id', 'users'), ('user_roles', 'user_id', 'users'),
         ('workspace_members', 'workspace_id', 'workspaces'), ('workspace_invitations', 'workspace_id', 'workspaces')]),
    notes=[
        ('users 1 – N verification_tokens', 'Mỗi tài khoản có nhiều mã dùng một lần (xác thực thư điện tử, đặt lại mật khẩu), kèm hạn dùng và thời điểm đã dùng.'),
        ('users 1 – N user_roles', 'Bảng phụ lưu các vai trò cục bộ của tài khoản, phản chiếu vai trò trong Keycloak.'),
        ('workspaces 1 – N workspace_members / workspace_invitations', 'Một không gian làm việc có nhiều thành viên (Chủ sở hữu, Quản trị viên, Thành viên, Khách) và nhiều lời mời; mỗi cặp (không gian, người được mời) chỉ có một lời mời đang chờ.'),
        ('Notification Service', 'Ba bảng độc lập, không khóa ngoại: user_id là sub của Keycloak, project_id / workspace_id chỉ lưu mã. Khóa chính kép: (user_id, category) và (user_id, project_id).')]))

SLIDES.append(dict(
    fig='Hình 3.29', title='Dự án và phân quyền',
    svg=diagram(
        [('WORK-SERVICE', 'work', ['projects', 'project_roles', 'permission_scheme_entries', 'role_assignments', 'invitations'])],
        [S('permission_scheme_entries', 0, 0), S('project_roles', 1, 0), S('role_assignments', 2, 0),
         S('projects', 1, 1, n=14, hide=('icon_url', 'template_category', 'default_assignee_type', 'progress_unit')),
         S('invitations', 2, 1)],
        [('permission_scheme_entries', 'role_id', 'project_roles'), ('role_assignments', 'role_id', 'project_roles'),
         ('project_roles', 'project_id', 'projects'), ('invitations', 'project_role_id', 'project_roles', 1)]),
    notes=[
        ('projects 1 – N project_roles', 'Mỗi dự án có ba vai trò mặc định: Quản trị viên, Thành viên, Người xem.'),
        ('project_roles 1 – N permission_scheme_entries', 'Bảng quyền: vai trò nào được cấp khóa quyền nào (permission_key). Hai bảng này và role_assignments đều giữ thêm project_id.'),
        ('project_roles 1 – N role_assignments', 'Phân vai: người dùng (sub Keycloak) giữ vai trò nào trong dự án; không có bản ghi thì bị từ chối (fail-closed).'),
        ('project_roles 1 – N invitations', 'Lời mời tham gia dự án mang theo vai trò sẽ được gán; chỉ khi chấp nhận mới sinh role_assignments.')]))

SLIDES.append(dict(
    fig='Hình 3.30', title='Loại công việc, trạng thái và quy trình',
    svg=diagram(
        [('WORK-SERVICE', 'work', ['work_item_types', 'workflow_schemes', 'workflow_scheme_mappings', 'workflows', 'workflow_transitions', 'statuses'])],
        [S('work_item_types', 0, 0), S('workflow_scheme_mappings', 1, 0), S('workflow_schemes', 2, 0),
         S('workflows', 0, 1), S('workflow_transitions', 1, 1, n=9), S('statuses', 2, 1)],
        [('workflow_scheme_mappings', 'work_item_type_id', 'work_item_types'),
         ('workflow_scheme_mappings', 'scheme_id', 'workflow_schemes'),
         ('workflow_scheme_mappings', 'workflow_id', 'workflows', 0),
         ('workflow_transitions', 'workflow_id', 'workflows'),
         ('workflow_transitions', 'from_status_id', 'statuses'), ('workflow_transitions', 'to_status_id', 'statuses', 1)]),
    notes=[
        ('workflow_schemes 1 – N workflow_scheme_mappings', 'Sơ đồ quy trình ánh xạ từng loại công việc sang một quy trình; mỗi bản ghi nối đúng một cặp (loại công việc, quy trình).'),
        ('workflows 1 – N workflow_transitions', 'Quy trình gồm nhiều bước chuyển; mỗi bước đi từ trạng thái nguồn đến trạng thái đích và lưu điều kiện, bộ kiểm tra, việc tự động sau chuyển dưới dạng JSONB.'),
        ('statuses 1 – N workflow_transitions', 'Một trạng thái có thể là nguồn hoặc đích của nhiều bước chuyển; trạng thái thuộc một trong ba nhóm Cần làm, Đang làm, Hoàn thành.'),
        ('Phạm vi dự án', 'Cả sáu bảng đều có project_id: cấu hình được tạo riêng cho từng dự án và được nhân bản cùng dự án mẫu.')]))

SLIDES.append(dict(
    fig='Hình 3.31', title='Công việc',
    svg=diagram(
        [('WORK-SERVICE', 'work', ['work_items', 'work_item_comments', 'work_item_links', 'work_item_attachments',
                                   'work_item_changelogs', 'work_item_label_maps', 'labels', 'projects', 'work_item_types',
                                   'statuses', 'sprints', 'components', 'versions'])],
        [S('projects', 0, 0, stub=True), S('work_item_types', 0, 1, stub=True), S('statuses', 0, 2, stub=True),
         S('sprints', 0, 3, stub=True), S('components', 0, 4, stub=True), S('versions', 0, 5, stub=True),
         S('work_items', 1, 0, n=18, hide=('description', 'original_estimate_seconds', 'remaining_estimate_seconds', 'custom_fields', 'start_date', 'resolved_at', 'resolution', 'in_backlog')),
         S('work_item_comments', 2, 0), S('work_item_links', 2, 1), S('work_item_attachments', 2, 2),
         S('work_item_changelogs', 3, 0), S('work_item_label_maps', 3, 1), S('labels', 3, 2)],
        [('work_items', 'project_id', 'projects'), ('work_items', 'type_id', 'work_item_types'),
         ('work_items', 'status_id', 'statuses'), ('work_items', 'sprint_id', 'sprints'),
         ('work_items', 'component_id', 'components'), ('work_items', 'fix_version_id', 'versions'),
         ('work_items', 'parent_id', 'work_items'),
         ('work_item_comments', 'work_item_id', 'work_items'), ('work_item_links', 'source_item_id', 'work_items'),
         ('work_item_attachments', 'work_item_id', 'work_items'), ('work_item_changelogs', 'work_item_id', 'work_items', 0),
         ('work_item_label_maps', 'work_item_id', 'work_items', 1), ('work_item_label_maps', 'label_id', 'labels')], stack=True),
    notes=[
        ('work_items → projects, work_item_types, statuses, sprints', 'Mỗi công việc thuộc một dự án, có một loại, một trạng thái và (tùy chọn) một giai đoạn; thành phần và phiên bản phát hành là tùy chọn. Các hộp mờ là bảng ở hình khác.'),
        ('work_items 1 – N work_items (parent_id)', 'Phân cấp ba tầng (hạng mục lớn, công việc, việc con) qua công việc cha; cột rank giữ thứ tự LexoRank, version là khóa lạc quan.'),
        ('work_items 1 – N comments / attachments / changelogs', 'Bình luận lồng nhau qua parent_comment_id; tệp đính kèm chỉ giữ đường dẫn (nội dung ở MinIO); nhật ký thay đổi chỉ thêm, ghi từng trường.'),
        ('work_item_links, work_item_label_maps', 'work_item_links nối hai công việc (chặn, gây ra, trùng lặp, liên quan); work_item_label_maps là bảng trung gian N – N giữa công việc và nhãn. assignee_id / reporter_id là sub Keycloak, không có khóa ngoại.')]))

SLIDES.append(dict(
    fig='Hình 3.32', title='Giai đoạn, bảng tiến độ, hoàn thành và đóng góp',
    svg=diagram(
        [('WORK-SERVICE', 'work', ['boards', 'board_swimlanes', 'board_columns', 'board_column_statuses', 'sprints',
                                   'sprint_report_snapshots', 'sprint_contribution_snapshots', 'contribution_ledger_entries',
                                   'work_item_completion_requests', 'statuses', 'work_items'])],
        [S('board_swimlanes', 0, 0), S('boards', 1, 0), S('board_columns', 2, 0),
         S('sprint_report_snapshots', 0, 1, hide=('chart_data', 'closed_by')), S('sprints', 1, 1, n=9), S('board_column_statuses', 2, 1),
         S('sprint_contribution_snapshots', 0, 2, n=10), S('contribution_ledger_entries', 1, 2),
         S('work_item_completion_requests', 2, 2, n=10, hide=('note', 'decision_note', 'proposed_resolution', 'complete_subtasks')),
         S('statuses', 3, 1, stub=True), S('work_items', 3, 2, stub=True)],
        [('board_swimlanes', 'board_id', 'boards'), ('board_columns', 'board_id', 'boards'),
         ('board_column_statuses', 'column_id', 'board_columns'), ('board_column_statuses', 'status_id', 'statuses'),
         ('sprint_report_snapshots', 'sprint_id', 'sprints'), ('sprint_contribution_snapshots', 'sprint_id', 'sprints'),
         ('contribution_ledger_entries', 'sprint_id', 'sprints'),
         ('work_item_completion_requests', 'work_item_id', 'work_items'),
         ('work_item_completion_requests', 'target_status_id', 'statuses', 1)]),
    notes=[
        ('boards 1 – N board_columns / board_swimlanes', 'Bảng tiến độ có nhiều cột (thứ tự, giới hạn việc đang làm tối thiểu, tối đa) và nhiều phân làn (theo hạng mục lớn, người thực hiện, mức ưu tiên).'),
        ('board_columns – board_column_statuses – statuses', 'Bảng trung gian gán trạng thái vào cột; một trạng thái không thuộc hai cột của cùng bảng.'),
        ('sprints 1 – N snapshots / ledger', 'Khi đóng giai đoạn lưu một bản chụp báo cáo (duy nhất mỗi giai đoạn, kèm JSONB biểu đồ) và các bản chụp đóng góp từng thành viên. Sổ ghi công chỉ thêm điểm cộng, trừ theo công việc.'),
        ('work_item_completion_requests', 'Yêu cầu “Tạm hoàn thành” chờ Quản trị viên duyệt, trỏ tới công việc và trạng thái đích; mỗi công việc tối đa một yêu cầu đang chờ. Mỗi dự án chỉ có một giai đoạn đang chạy.')]))

SLIDES.append(dict(
    fig='Hình 3.33', title='Mẫu dự án, GitHub, bộ lọc và hộp thư sự kiện',
    svg=diagram(
        [('WORK-SERVICE', 'work', ['project_clones', 'project_github_repos', 'work_item_github_links', 'user_github_tokens',
                                   'outbox_events', 'saved_filters', 'projects', 'work_items'])],
        [S('project_clones', 0, 0, n=9), S('project_github_repos', 0, 1, n=7, hide=('webhook_id', 'webhook_secret', 'repo_url', 'repo_owner', 'repo_name', 'last_synced_at', 'pr_close_keywords', 'connected_by_user_id', 'auto_move_in_review_on_pr', 'auto_close_task_on_pr_merge', 'auto_close_github_issue_on_done', 'auto_close_task_on_issue_close')),
         S('saved_filters', 0, 2),
         S('projects', 1, 0, stub=True), S('work_items', 1, 1, stub=True),
         S('work_item_github_links', 2, 0, n=12), S('user_github_tokens', 2, 1, n=11), S('outbox_events', 2, 2)],
        [('project_clones', 'source_project_id', 'projects'), ('project_clones', 'cloned_project_id', 'projects', 1),
         ('project_github_repos', 'project_id', 'projects', 2), ('saved_filters', 'project_id', 'projects', 3),
         ('work_item_github_links', 'work_item_id', 'work_items'), ('work_item_github_links', 'project_id', 'projects', 1)],
        stack=True),
    notes=[
        ('projects – project_clones', 'Mỗi lần tạo dự án từ mẫu, lưu thành mẫu hoặc nhân bản ghi một dòng lịch sử: dự án nguồn, dự án mới, kiểu, độ dời ngày, tùy chọn và thống kê (JSONB).'),
        ('project_github_repos, work_item_github_links', 'Dự án liên kết một kho GitHub kèm các tùy chọn tự động; mỗi liên kết nối một công việc với yêu cầu hợp nhất hoặc Issue của kho đó (khớp qua project_id).'),
        ('user_github_tokens', 'Tài khoản GitHub của người dùng (user_id là sub Keycloak); token truy cập và làm mới được mã hóa, không có khóa ngoại.'),
        ('outbox_events, saved_filters', 'outbox_events ghi cùng giao dịch nghiệp vụ rồi chuyển lên Kafka, dùng chung cho Work Service và Workspace Service. saved_filters lưu bộ lọc của dự án.')]))

SLIDES.append(dict(
    fig='Hình 3.34', title='Trợ lý AI',
    svg=diagram(
        [('AI-SERVICE', 'ai', ['ai_conversations', 'ai_messages', 'ai_user_memories', 'ai_usage_logs', 'ai_pending_interactions', 'ai_user_settings'])],
        [S('ai_messages', 0, 0, n=9), S('ai_conversations', 1, 0, n=10), S('ai_user_memories', 2, 0),
         S('ai_usage_logs', 0, 1), S('ai_pending_interactions', 1, 1, n=10), S('ai_user_settings', 2, 1)],
        [('ai_messages', 'conversation_id', 'ai_conversations'),
         ('ai_user_memories', 'source_conversation_id', 'ai_conversations'),
         ('ai_usage_logs', 'conversation_id', 'ai_conversations', 0),
         ('ai_pending_interactions', 'conversation_id', 'ai_conversations')]),
    notes=[
        ('ai_conversations 1 – N ai_messages', 'Mỗi hội thoại có nhiều tin nhắn đánh thứ tự (seq); nội dung lưu JSONB, kèm số token vào / ra.'),
        ('ai_conversations 1 – N ai_pending_interactions', 'Thẻ xác nhận thao tác ghi hoặc câu hỏi ngược đang chờ người dùng; liên kết thêm với tin nhắn đã sinh ra nó (message_id).'),
        ('ai_conversations 1 – N ai_usage_logs / ai_user_memories', 'Nhật ký token (đầu vào, đầu ra, suy luận, bộ nhớ đệm, chi phí) theo từng lượt gọi; bộ nhớ dài hạn ghi nhận hội thoại gốc đã sinh ra nó.'),
        ('ai_user_settings', 'Bảng độc lập, khóa chính là user_id (sub Keycloak): bật tắt bộ nhớ và hạn mức lượt gọi mỗi ngày.')]))

SLIDES.append(dict(
    fig='Bổ sung', title='Cấu hình mở rộng của dự án',
    badge='Bổ sung: chưa có trong các hình 3.28 – 3.34',
    svg=diagram(
        [('WORK-SERVICE', 'work', ['components', 'versions', 'custom_field_definitions', 'automation_rules',
                                   'work_item_component_maps', 'projects', 'work_items'])],
        [S('components', 0, 0), S('work_item_component_maps', 0, 1), S('versions', 0, 2),
         S('projects', 1, 0, stub=True), S('work_items', 1, 1, stub=True),
         S('custom_field_definitions', 2, 0), S('automation_rules', 2, 1)],
        [('components', 'project_id', 'projects'), ('versions', 'project_id', 'projects', 1),
         ('custom_field_definitions', 'project_id', 'projects', 2), ('automation_rules', 'project_id', 'projects', 3),
         ('work_item_component_maps', 'work_item_id', 'work_items'), ('work_item_component_maps', 'component_id', 'components')],
        stack=True),
    notes=[
        ('projects 1 – N components / versions', 'Thành phần và phiên bản phát hành của dự án; work_items trỏ tới chúng qua component_id và fix_version_id.'),
        ('work_item_component_maps', 'Bảng trung gian N – N giữa công việc và thành phần.'),
        ('custom_field_definitions, automation_rules', 'Định nghĩa trường tùy chỉnh và quy tắc tự động hóa của dự án (dự phòng).'),
        ('Tình trạng sử dụng', 'Dữ liệu các bảng này chủ yếu được nạp từ dự án mẫu, chưa có giao diện quản lý riêng; vẫn được nhân bản khi tạo dự án từ mẫu.')]))

# --------------------------------------------------------------------------------------- HTML
CSS = """
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;background:#0f172a;font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;color:#0f172a;overflow:hidden}
#stage{position:absolute;left:50%;top:50%;width:1600px;height:900px;transform-origin:center center}
.slide{position:absolute;inset:0;background:#fff;display:none;flex-direction:column;padding:34px 48px 46px;border-radius:6px}
.slide.on{display:flex}
.hd{display:flex;align-items:baseline;gap:16px;border-bottom:2px solid #e2e8f0;padding-bottom:12px}
.fig{font-size:15px;font-weight:700;color:#2563eb;background:#eff6ff;border-radius:6px;padding:3px 10px;white-space:nowrap}
.fig.add{color:#b45309;background:#fffbeb}
h1{font-size:30px;font-weight:700;letter-spacing:-.01em}
.badge{margin-left:auto;font-size:13px;color:#b45309}
.dia{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:6px 0}
.dia svg{width:100%;height:100%}
.notes{display:grid;grid-template-columns:1fr 1fr;gap:8px 30px;border-top:2px solid #e2e8f0;padding-top:12px}
.notes div{font-size:13.5px;line-height:1.42;color:#334155}
.notes b{display:block;font-size:13.5px;color:#0f172a;font-family:Consolas,"Cascadia Mono",monospace;font-weight:600;margin-bottom:1px}
.ft{position:absolute;right:48px;bottom:7px;font-size:11px;color:#94a3b8}
/* SVG */
.th{font:700 14px "Segoe UI",sans-serif;fill:#fff}
.cn{font:13px Consolas,"Cascadia Mono",monospace;fill:#0f172a}.cn.pk{font-weight:700}
.ct{font:11.5px "Segoe UI",sans-serif;fill:#64748b}
.key{font:700 10px "Segoe UI",sans-serif}
.fr{font:700 13px "Segoe UI",sans-serif;letter-spacing:.04em}
.rel{fill:none;stroke:#475569;stroke-width:1.4;stroke-dasharray:6 4}
.dec{fill:none;stroke:#334155;stroke-width:1.6}
.stub{opacity:.55}
/* tiêu đề + tổng quan */
.cover{justify-content:center}
.cover h1{font-size:52px;line-height:1.15;max-width:1200px;margin-bottom:18px}
.cover p.sub{font-size:22px;color:#475569;margin-bottom:34px}
.stats{display:flex;gap:18px;margin-bottom:34px}
.stat{border:2px solid #e2e8f0;border-radius:12px;padding:14px 22px;min-width:150px}
.stat b{display:block;font-size:40px;line-height:1.1;color:#2563eb}.stat span{font-size:14px;color:#475569}
.svcs{display:flex;gap:12px;flex-wrap:wrap}
.svc{border-radius:10px;padding:10px 16px;color:#fff;font-weight:700;font-size:15px}
.svc small{display:block;font-weight:400;font-size:12.5px;opacity:.9}
.two{display:grid;grid-template-columns:1fr 1fr;gap:26px;flex:1;margin-top:16px;min-height:0}
.card{border:2px solid #e2e8f0;border-radius:12px;padding:16px 20px;overflow:hidden}
.card h2{font-size:18px;margin-bottom:8px;color:#1e293b}
.card li{font-size:14.5px;line-height:1.5;margin:0 0 5px 18px;color:#334155}
table.x{border-collapse:collapse;width:100%;font-size:13.5px}
table.x th{text-align:left;background:#f1f5f9;padding:6px 8px;border-bottom:2px solid #cbd5e1}
table.x td{padding:5px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top}
table.x td:first-child{font-family:Consolas,monospace;font-weight:600;white-space:nowrap}
/* điều hướng */
#nav{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;background:#1e293bcc;padding:6px 12px;border-radius:999px;z-index:9}
#nav button{background:#334155;color:#fff;border:0;border-radius:999px;width:30px;height:30px;cursor:pointer;font-size:15px}
#nav button:hover{background:#475569}#nav span{color:#cbd5e1;font-size:13px;min-width:54px;text-align:center}
@media print{html,body{overflow:visible;background:#fff}#nav{display:none}#stage{position:static;transform:none!important;width:auto;height:auto}
.slide{display:flex!important;position:relative;width:1600px;height:900px;page-break-after:always}@page{size:1600px 900px;margin:0}}
"""

JS = """
const slides=[...document.querySelectorAll('.slide')],st=document.getElementById('stage'),cnt=document.getElementById('cnt');
let i=0;
function show(n){i=Math.max(0,Math.min(slides.length-1,n));slides.forEach((s,k)=>s.classList.toggle('on',k===i));cnt.textContent=(i+1)+' / '+slides.length;history.replaceState(null,'','#'+(i+1))}
function fit(){const k=Math.min(innerWidth/1600,(innerHeight-0)/900)*0.98;st.style.transform='translate(-50%,-50%) scale('+k+')'}
addEventListener('resize',fit);
addEventListener('keydown',e=>{if(['ArrowRight','PageDown',' ','Enter'].includes(e.key)){e.preventDefault();show(i+1)}
if(['ArrowLeft','PageUp','Backspace'].includes(e.key)){e.preventDefault();show(i-1)}if(e.key==='Home')show(0);if(e.key==='End')show(slides.length-1);
if(e.key==='f'){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}});
document.getElementById('prev').onclick=()=>show(i-1);document.getElementById('next').onclick=()=>show(i+1);
fit();show((parseInt(location.hash.slice(1))||1)-1);
"""


def main():
    total = sum(len(es) for es in ENT.values())
    per = {k: len(v) for k, v in ENT.items()}
    parts = []
    # slide 1: tổng quan
    svc_desc = {'identity': 'Tài khoản, mã xác thực', 'workspace': 'Không gian, thành viên, lời mời',
                'work': 'Dự án, công việc, quy trình, giai đoạn', 'notification': 'Thông báo và cài đặt', 'ai': 'Trợ lý AI'}
    chips = ''.join(f'<div class="svc" style="background:{SVC_COLOR[k]}">{SVC_LABEL[k].replace("-SERVICE","")} · {per[k]} bảng<small>{svc_desc[k]}</small></div>'
                    for k in ('identity', 'workspace', 'work', 'notification', 'ai'))
    parts.append(f"""<section class="slide cover on"><h1>Thiết kế cơ sở dữ liệu cho toàn hệ thống</h1>
<p class="sub">Mục 3.3.3 · Một PostgreSQL chung (datn_main_db), mỗi dịch vụ sở hữu nhóm bảng riêng</p>
<div class="stats"><div class="stat"><b>{total}</b><span>bảng</span></div><div class="stat"><b>5</b><span>dịch vụ sở hữu dữ liệu</span></div>
<div class="stat"><b>{len(SLIDES)}</b><span>sơ đồ thực thể</span></div><div class="stat"><b>0</b><span>khóa ngoại giữa các dịch vụ</span></div></div>
<div class="svcs">{chips}</div><div class="ft">← → để chuyển slide · F toàn màn hình</div></section>""")
    # slide 2: nguyên tắc
    parts.append("""<section class="slide"><div class="hd"><span class="fig">Nguyên tắc</span><h1>Quy ước thiết kế và chiến lược lưu trữ</h1></div>
<div class="two"><div class="card"><h2>Quy ước ở tầng cơ sở dữ liệu</h2><ul>
<li>Mỗi dịch vụ chỉ truy cập bảng của mình; có thể tách thành cơ sở dữ liệu riêng mà không đổi mã nghiệp vụ.</li>
<li>Không có khóa ngoại giữa các dịch vụ: đối tượng của dịch vụ khác chỉ lưu mã (user_id là <b>sub của Keycloak</b>, workspace_id, project_id).</li>
<li>Kiểm tra hợp lệ và trao đổi dữ liệu liên dịch vụ qua REST đồng bộ hoặc Kafka bất đồng bộ.</li>
<li>Cấu trúc quản lý theo phiên bản bằng Flyway; riêng Identity Service do ORM tự tạo bảng.</li>
<li>outbox_events dùng chung cho Work Service và Workspace Service để phát sự kiện cho Notification Service.</li></ul></div>
<div class="card"><h2>Chiến lược lưu trữ</h2><ul>
<li><b>PostgreSQL</b>: dữ liệu nghiệp vụ quan hệ chặt, giao dịch ACID; JSONB cho điều kiện, bộ kiểm tra, việc sau chuyển, dữ liệu biểu đồ báo cáo, tin nhắn AI.</li>
<li><b>Redis</b>: dữ liệu tạm có thời hạn (khóa, bộ đếm lượt gọi).</li>
<li><b>MinIO</b>: nội dung tệp đính kèm; bảng chỉ giữ đường dẫn.</li>
<li><b>Kafka</b>: lưu tạm sự kiện thông báo.</li>
<li>Ràng buộc quan trọng: mỗi dự án tối đa một giai đoạn đang chạy; mỗi công việc tối đa một yêu cầu hoàn thành chờ duyệt; mỗi giai đoạn một bản chụp báo cáo; khóa chống trùng thông báo và mã công việc là duy nhất.</li></ul></div></div></section>""")
    for s in SLIDES:
        badge = f'<span class="badge">{esc(s["badge"])}</span>' if s.get('badge') else ''
        notes = ''.join(f'<div><b>{esc(a)}</b>{esc(b)}</div>' for a, b in s['notes'])
        parts.append(f"""<section class="slide"><div class="hd"><span class="fig{' add' if s['fig']=='Bổ sung' else ''}">{esc(s['fig'])}</span><h1>{esc(s['title'])}</h1>{badge}</div>
<div class="dia">{s['svg']}</div><div class="notes">{notes}</div></section>""")
    # slide cuối: tham chiếu liên dịch vụ
    parts.append("""<section class="slide"><div class="hd"><span class="fig">Liên dịch vụ</span><h1>Tham chiếu mềm giữa các dịch vụ (không có khóa ngoại)</h1></div>
<div class="two" style="grid-template-columns:1.25fr 1fr"><div class="card"><table class="x"><tr><th>Mã được tham chiếu</th><th>Nguồn</th><th>Nơi lưu giá trị</th></tr>
<tr><td>Keycloak sub</td><td>Identity (users.keycloak_id)</td><td>workspace_members.user_id, role_assignments.user_id, projects.lead_user_id, work_items.assignee_id / reporter_id, notifications.recipient_id, ai_*.user_id</td></tr>
<tr><td>workspace_id</td><td>Workspace (workspaces.id)</td><td>projects.workspace_id, notifications.workspace_id, ai_conversations.workspace_id</td></tr>
<tr><td>project_id</td><td>Work (projects.id)</td><td>notification_project_mutes.project_id, ai_conversations.project_id, ai_user_memories.project_id</td></tr></table></div>
<div class="card"><h2>Cách giữ nhất quán</h2><ul>
<li><b>users.id</b> chỉ dùng trong Identity Service; mọi bảng nghiệp vụ dùng <b>sub</b> của Keycloak làm mã người dùng.</li>
<li>Tên người dùng được tra hàng loạt qua REST (Feign) khi cần hiển thị, không sao chép vào bảng nghiệp vụ.</li>
<li>Sự kiện thông báo đi qua <b>outbox_events → Kafka → notifications</b>: ghi cùng giao dịch nên không mất sự kiện.</li>
<li>Xóa mềm (deleted_at) ở workspaces, projects, work_items để giữ lịch sử.</li></ul></div></div></section>""")
    out = f"""<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Thiết kế cơ sở dữ liệu · DATN-2026</title><style>{CSS}</style></head><body><div id="stage">{''.join(parts)}</div>
<div id="nav"><button id="prev" title="Trước">‹</button><span id="cnt"></span><button id="next" title="Sau">›</button></div><script>{JS}</script></body></html>"""
    p = os.path.join(HERE, 'thiet_ke_co_so_du_lieu.html')
    open(p, 'w', encoding='utf-8', newline='\n').write(out)
    print('ok', p, len(parts), 'slide')


main()
