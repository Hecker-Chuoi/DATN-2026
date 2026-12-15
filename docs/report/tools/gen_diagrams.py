# -*- coding: utf-8 -*-
"""Sinh sơ đồ hoạt động, kiến trúc, lớp, ERD, điều hướng cho Chương 3 -> docs/report/img/*.png
Chạy: python -X utf8 extract_entities.py && python -X utf8 gen_diagrams.py
"""
import json, os, re, sys
from diagram_lib import *

HERE = os.path.dirname(os.path.abspath(__file__))
ENT = json.load(open(os.path.join(HERE, 'entities.json'), encoding='utf-8'))
BY_CLS = {e['cls']: (s, e) for s, es in ENT.items() for e in es}
BY_TBL = {e['table']: (s, e) for s, es in ENT.items() for e in es}

AUDIT = {'created_at', 'updated_at', 'deleted_at', 'created_by', 'updated_by', 'version'}
TARGET = {'project': 'projects', 'workspace': 'workspaces', 'item': 'work_items', 'work_item': 'work_items',
          'source_item': 'work_items', 'target_item': 'work_items', 'type': 'work_item_types',
          'work_item_type': 'work_item_types', 'status': 'statuses', 'from_status': 'statuses',
          'to_status': 'statuses', 'target_status': 'statuses', 'role': 'project_roles',
          'project_role': 'project_roles', 'scheme': 'workflow_schemes', 'workflow': 'workflows',
          'column': 'board_columns', 'board': 'boards', 'sprint': 'sprints', 'label': 'labels',
          'component': 'components', 'fix_version': 'versions', 'source_project': 'projects',
          'cloned_project': 'projects', 'conversation': 'ai_conversations', 'message': 'ai_messages',
          'parent': 'SELF', 'parent_comment': 'SELF', 'source_event': 'outbox_events',
          'source_conversation': 'ai_conversations'}


def fk_target(table, col):
    if not col.endswith('_id') or col == 'id':
        return None
    t = TARGET.get(col[:-3])
    if t is None and col == 'user_id' and table in ('verification_tokens', 'user_roles'):
        t = 'users'
    if t == 'SELF':
        return table
    # chỉ coi là khóa ngoại khi bảng đích cùng dịch vụ (tham chiếu giữa dịch vụ chỉ lưu mã, không có khóa ngoại)
    if t in BY_TBL and BY_TBL[t][0] == BY_TBL[table][0]:
        return t
    return None


def er_rows(table, n=10, hide=()):
    s, e = BY_TBL[table]
    seen, pk, fks, rest = set(), [], [], []
    for f in e['fields']:
        c = f['column']
        if c in seen or c in hide:
            continue
        seen.add(c)
        if f['pk'] or c == 'id':
            pk.append(('PK', c, f['sql']))
        elif fk_target(table, c):
            fks.append(('FK', c, f['sql']))
        elif c not in AUDIT and c not in ('created_at', 'updated_at'):
            rest.append(('', c, f['sql']))
    rows = pk + fks + rest
    return rows[:n]


def cls_rows(cls, n=9, hide=()):
    s, e = BY_CLS[cls]
    out, seen = [], set()
    for f in e['fields']:
        if f['name'] in hide or f['name'] in ('createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy'):
            continue
        if f['name'] in seen:
            continue
        seen.add(f['name'])
        t = f['jtype'].replace('Map<String,Object>', 'Map').replace('List<', 'List<')
        out.append(f'-{f["name"]} : {t}')
    return out[:n]


# --------------------------------------------------------------------------- bố cục lưới
def layout(frames, w, ncols, gx=0.75, gy=0.7, pad=0.35, top_title=0.55, make_rows=None, kind='er', fs=7.4):
    """frames: [(tiêu đề, [tên entity])]. Trả về (Canvas, {tên: Box}) sau khi vẽ khung + hộp."""
    probe = Canvas(1, 1)
    plan = []
    y = 0.15
    for title, names, *opt in frames:
        nc = opt[0] if opt else ncols
        rows_of = {n: make_rows(n) for n in names if n}
        hts = {}
        for n in names:
            if n:
                hts[n] = Box(probe, 0, 0, w, n, rows_of[n], kind=kind, fs=fs).h
        grid, ry, rowmax = {}, y + top_title + pad, []
        for i in range(0, len(names), nc):
            chunk = names[i:i + nc]
            mh = max(hts[n] for n in chunk if n)
            for j, n in enumerate(chunk):
                if n:
                    grid[n] = (pad + j * (w + gx), ry)
            ry += mh + gy
            rowmax.append(mh)
        fh = ry - gy + pad - y
        plan.append((title, y, fh, nc, grid, rows_of))
        y += fh + 0.35
    maxc = max(p[3] for p in plan)
    W = pad * 2 + maxc * w + (maxc - 1) * gx
    plt.close(probe.fig)
    cv = Canvas(W + 0.3, y)
    boxes = {}
    for title, fy, fh, nc, grid, rows_of in plan:
        cv.package(0.0, fy, W, fh, title)
        for n, (bx, by) in grid.items():
            boxes[n] = Box(cv, bx, by, w, n, rows_of[n], kind=kind, fs=fs)
    return cv, boxes


def er(fname, frames, rels, w=2.75, ncols=3, n=10, hide=None, gx=0.85, gy=0.75):
    """rels: (a, b, ka, kb, side[, oa, ob]) ; side bắt buộc: hai bảng ở cột kề nhau (h) hoặc hàng kề nhau (v)."""
    hide = hide or {}
    cv, bx = layout(frames, w, ncols, gx=gx, gy=gy, make_rows=lambda t: er_rows(t, n, hide.get(t, ())), kind='er')
    for r in rels:
        a_, b_, ka, kb, side = r[:5]
        vo = next((x[1] for x in r if isinstance(x, tuple)), 0.0)
        r = tuple(x for x in r if not isinstance(x, tuple))
        oa, ob = (r[5], r[6]) if len(r) > 6 else (0.0, 0.0)
        connect(cv, bx[a_], bx[b_], ka, kb, ls='--', side=side, oa=oa, ob=ob, via_off=vo)
    cv.save(fname)


def cld(fname, frames, rels, w=2.55, ncols=3, n=9, hide=None, extra=None, gx=0.95, gy=0.8):
    """rels: (a, b, ka, kb, la, lb, side[, oa, ob][, 'dash'])"""
    hide = hide or {}
    extra = extra or {}

    def rows(c):
        return extra[c] if c in extra else cls_rows(c, n, hide.get(c, ()))
    cv, bx = layout(frames, w, ncols, gx=gx, gy=gy, make_rows=rows, kind='class', fs=7.6)
    for r in rels:
        vo = next((x[1] for x in r if isinstance(x, tuple)), 0.0)
        r = tuple(x for x in r if not isinstance(x, tuple))
        a_, b_, ka, kb, la, lb, side = r[:7]
        oa, ob = (r[7], r[8]) if len(r) > 8 and not isinstance(r[7], str) else (0.0, 0.0)
        dash = '--' if 'dash' in r else '-'
        connect(cv, bx[a_], bx[b_], ka, kb, la, lb, ls=dash, side=side, oa=oa, ob=ob, via_off=vo)
    cv.save(fname)


# ------------------------------------------------------------------------------ sơ đồ lớp
def class_diagrams_all():
    HIDE_WI = ('description', 'originalEstimateSeconds', 'remainingEstimateSeconds', 'timeSpentSeconds', 'customFields',
               'startDate', 'resolvedAt', 'resolution', 'reporterId', 'storyPoints', 'rank', 'componentId', 'fixVersionId',
               'sprintId', 'priority', 'version')
    cld('cls_du_an_cong_viec.png', [
        ('WORK-SERVICE: DỰ ÁN, CÔNG VIỆC VÀ QUY TRÌNH',
         ['Project', 'WorkItem', 'WorkItemLink', 'Workflow', 'Status', 'WorkItemType', 'WorkflowTransition'])],
        [('Project', 'WorkItem', 'diamond', 'none', '1', '*', 'h'),
         ('WorkItem', 'WorkItemLink', 'diamond', 'none', '1', '*', 'h'),
         ('Project', 'Workflow', 'diamond', 'none', '1', '*', 'v'),
         ('Workflow', 'WorkflowTransition', 'diamond', 'none', '1', '*', 'v'),
         ('WorkflowTransition', 'Status', 'none', 'none', '*', '2', 'h'),
         ('WorkItem', 'Status', 'none', 'none', '*', '1', 'v', -0.25, 0.0),
         ('WorkItem', 'WorkItemType', 'none', 'none', '*', '1', 'v', 0.25, 0.0)],
        ncols=3, n=9, hide={'Project': ('iconUrl', 'defaultAssigneeType', 'templateCategory', 'startDate', 'endDate', 'description'),
                            'WorkItem': HIDE_WI, 'WorkItemType': ('description', 'iconName', 'colorHex')})
    cld('cls_giai_doan_bang.png', [
        ('WORK-SERVICE: GIAI ĐOẠN, BẢNG TIẾN ĐỘ, HOÀN THÀNH VÀ ĐÓNG GÓP',
         ['BoardColumn', 'Board', 'BoardSwimlane', 'SprintReportSnapshot', 'Sprint', 'SprintContributionSnapshot',
          'ContributionLedgerEntry', 'WorkItemCompletionRequest'])],
        [('Board', 'BoardColumn', 'diamond', 'none', '1', '*', 'h'),
         ('Board', 'BoardSwimlane', 'diamond', 'none', '1', '*', 'h'),
         ('Sprint', 'SprintReportSnapshot', 'diamond', 'none', '1', '0..1', 'h'),
         ('Sprint', 'SprintContributionSnapshot', 'diamond', 'none', '1', '*', 'h'),
         ('Sprint', 'ContributionLedgerEntry', 'diamond', 'none', '1', '*', 'v'),
         ('WorkItemCompletionRequest', 'ContributionLedgerEntry', 'none', 'none', None, None, 'h', 0.0, 0.0, 'dash')],
        ncols=3, n=8, hide={'WorkItemCompletionRequest': ('note', 'decisionNote', 'proposedResolution', 'completeSubtasks',
                                                          'requesterId', 'projectId'),
                            'ContributionLedgerEntry': ('note',), 'Sprint': ('goal',)})
    cld('cls_khong_gian_phan_quyen.png', [
        ('WORKSPACE-SERVICE: KHÔNG GIAN LÀM VIỆC', ['WorkspaceMember', 'Workspace', 'WorkspaceInvitation']),
        ('WORK-SERVICE: PHÂN QUYỀN VÀ LỜI MỜI TRONG DỰ ÁN',
         ['PermissionSchemeEntry', 'ProjectRole', 'RoleAssignment', None, 'Invitation'])],
        [('Workspace', 'WorkspaceMember', 'diamond', 'none', '1', '*', 'h'),
         ('Workspace', 'WorkspaceInvitation', 'diamond', 'none', '1', '*', 'h'),
         ('ProjectRole', 'PermissionSchemeEntry', 'diamond', 'none', '1', '*', 'h'),
         ('ProjectRole', 'RoleAssignment', 'diamond', 'none', '1', '*', 'h'),
         ('ProjectRole', 'Invitation', 'none', 'none', '1', '*', 'v')],
        ncols=3, n=8, w=2.5)
    cld('cls_mau_github.png', [
        ('WORK-SERVICE: MẪU DỰ ÁN, GITHUB, BỘ LỌC VÀ HỘP THƯ SỰ KIỆN',
         ['SavedFilter', 'Project', 'ProjectGitHubRepo', 'ProjectClone', 'WorkItem', 'WorkItemGitHubLink',
          'OutboxEvent', 'UserGitHubToken'])],
        [('Project', 'SavedFilter', 'diamond', 'none', '1', '*', 'h'),
         ('Project', 'ProjectGitHubRepo', 'diamond', 'none', '1', '0..1', 'h'),
         ('Project', 'ProjectClone', 'none', 'none', '1', '*', 'h', 0.3, 0.0, ('via', -0.3)),
         ('Project', 'WorkItem', 'diamond', 'none', '1', '*', 'v'),
         ('WorkItem', 'WorkItemGitHubLink', 'diamond', 'none', '1', '*', 'h'),
         ('ProjectGitHubRepo', 'WorkItemGitHubLink', 'none', 'none', None, None, 'v', 0.0, 0.0, 'dash')],
        ncols=3, n=8, extra={'Project': ['-id : UUID', '-key : String', '-isTemplate : Boolean'],
                             'WorkItem': ['-id : UUID', '-code : String', '-statusId : UUID']},
        hide={'ProjectGitHubRepo': ('webhookId', 'webhookSecret', 'lastSyncedAt', 'repoUrl', 'repoOwner', 'repoName',
                                    'connectedByUserId', 'prCloseKeywords', 'autoCloseTaskOnIssueClose', 'autoCloseGithubIssueOnDone',
                                    'autoCloseTaskOnPrMerge'),
              'ProjectClone': ('options', 'stats', 'createdBy')})
    cld('cls_thong_bao_ai.png', [
        ('NOTIFICATION-SERVICE: THÔNG BÁO', ['NotificationPreference', 'Notification', 'ProjectMute']),
        ('AI-SERVICE: TRỢ LÝ AI',
         ['AiMessage', 'AiConversation', 'AiUserMemory', 'AiUsageLog', 'AiPendingInteraction', 'AiUserSettings'])],
        [('Notification', 'NotificationPreference', 'none', 'none', None, None, 'h', 0.0, 0.0, 'dash'),
         ('Notification', 'ProjectMute', 'none', 'none', None, None, 'h', 0.0, 0.0, 'dash'),
         ('AiConversation', 'AiMessage', 'diamond', 'none', '1', '*', 'h'),
         ('AiConversation', 'AiUserMemory', 'none', 'none', '1', '*', 'h'),
         ('AiConversation', 'AiPendingInteraction', 'diamond', 'none', '1', '*', 'v'),
         ('AiConversation', 'AiUsageLog', 'none', 'none', '1', '*', 'h', 0.3, 0.0)],
        ncols=3, n=9, hide={'Notification': ('title', 'body', 'link', 'projectId', 'workspaceId', 'entityType', 'entityId',
                                              'dedupKey', 'groupKey', 'sourceEventId', 'actorCount', 'readAt', 'metadata',
                                              'category', 'severity', 'actorId'),
                            'AiPendingInteraction': ('payload', 'callId', 'messageId', 'answer')})


# ------------------------------------------------------------------------------------ ERD
def er_diagrams():
    er('er_dinh_danh_khong_gian.png', [
        ('IDENTITY-SERVICE', ['verification_tokens', 'users', 'user_roles'], 3),
        ('WORKSPACE-SERVICE', ['workspace_members', 'workspaces', 'workspace_invitations'], 3),
        ('NOTIFICATION-SERVICE', ['notification_preferences', 'notifications', 'notification_project_mutes'], 3)],
        [('users', 'verification_tokens', 'one', 'many', 'h'),
         ('users', 'user_roles', 'one', 'many', 'h'),
         ('workspaces', 'workspace_members', 'one', 'many', 'h'),
         ('workspaces', 'workspace_invitations', 'one', 'many', 'h')], n=11)
    er('er_du_an_phan_quyen.png', [
        ('WORK-SERVICE: DỰ ÁN VÀ PHÂN QUYỀN',
         ['permission_scheme_entries', 'project_roles', 'role_assignments', None, 'projects', 'invitations'])],
        [('project_roles', 'permission_scheme_entries', 'one', 'many', 'h'),
         ('project_roles', 'role_assignments', 'one', 'many', 'h'),
         ('projects', 'project_roles', 'one', 'many', 'v'),
         ('invitations', 'project_roles', 'many', 'one', 'v', 0.0, 0.3)],
        n=10, hide={'projects': ('icon_url', 'description', 'template_category', 'default_assignee_type')})
    er('er_cau_hinh.png', [
        ('WORK-SERVICE: LOẠI CÔNG VIỆC, TRẠNG THÁI VÀ QUY TRÌNH',
         ['work_item_types', 'workflow_scheme_mappings', 'workflow_schemes', 'workflows', 'workflow_transitions',
          'statuses'])],
        [('workflow_scheme_mappings', 'work_item_types', 'many', 'one', 'h'),
         ('workflow_scheme_mappings', 'workflow_schemes', 'many', 'one', 'h'),
         ('workflow_scheme_mappings', 'workflows', 'many', 'one', 'h', 0.3, -0.3, ('via', 0.3)),
         ('workflows', 'workflow_transitions', 'one', 'many', 'h'),
         ('statuses', 'workflow_transitions', 'one', 'many', 'h')], n=10)
    er('er_cong_viec.png', [
        ('WORK-SERVICE: CÔNG VIỆC',
         ['work_item_comments', 'work_items', 'work_item_links', 'work_item_attachments', 'work_item_changelogs',
          'work_item_label_maps', None, None, 'labels'])],
        [('work_items', 'work_item_comments', 'one', 'many', 'h'),
         ('work_items', 'work_item_links', 'one', 'many', 'h'),
         ('work_items', 'work_item_attachments', 'one', 'many', 'h', 0.3, 0.0),
         ('work_items', 'work_item_changelogs', 'one', 'many', 'v'),
         ('work_items', 'work_item_label_maps', 'one', 'many', 'h', 0.35, 0.0),
         ('labels', 'work_item_label_maps', 'one', 'many', 'v')], n=11,
        hide={'work_items': ('description', 'original_estimate_seconds', 'remaining_estimate_seconds', 'time_spent_seconds',
                             'custom_fields', 'start_date', 'resolved_at', 'story_points', 'resolution', 'priority',
                             'reporter_id', 'assignee_id', 'rank', 'summary', 'fix_version_id', 'component_id', 'sprint_id',
                             'due_date')})
    er('er_giai_doan_dong_gop.png', [
        ('WORK-SERVICE: GIAI ĐOẠN, BẢNG TIẾN ĐỘ, HOÀN THÀNH VÀ ĐÓNG GÓP',
         ['board_swimlanes', 'boards', 'board_columns', 'sprint_report_snapshots', 'sprints', 'board_column_statuses',
          'sprint_contribution_snapshots', 'contribution_ledger_entries', 'work_item_completion_requests'])],
        [('boards', 'board_swimlanes', 'one', 'many', 'h'),
         ('boards', 'board_columns', 'one', 'many', 'h'),
         ('board_columns', 'board_column_statuses', 'one', 'many', 'v'),
         ('sprints', 'sprint_report_snapshots', 'one', 'many', 'h'),
         ('sprints', 'sprint_contribution_snapshots', 'one', 'many', 'v'),
         ('sprints', 'contribution_ledger_entries', 'one', 'many', 'v', 0.3, 0.0)], n=9,
        hide={'work_item_completion_requests': ('note', 'decision_note', 'proposed_resolution', 'complete_subtasks'),
              'sprint_report_snapshots': ('chart_data',)})
    er('er_mau_github_su_kien.png', [
        ('WORK-SERVICE: MẪU DỰ ÁN, GITHUB, BỘ LỌC VÀ HỘP THƯ SỰ KIỆN',
         ['project_clones', 'project_github_repos', 'work_item_github_links', 'user_github_tokens', 'outbox_events',
          'saved_filters'])],
        [('project_github_repos', 'work_item_github_links', 'one', 'many', 'h')], n=10,
        hide={'project_github_repos': ('webhook_id', 'webhook_secret', 'repo_url', 'repo_owner', 'repo_name',
                                       'last_synced_at', 'pr_close_keywords', 'connected_by_user_id',
                                       'auto_move_in_review_on_pr', 'auto_close_task_on_pr_merge',
                                       'auto_close_github_issue_on_done', 'auto_close_task_on_issue_close')})
    er('er_tro_ly_ai.png', [
        ('AI-SERVICE: TRỢ LÝ AI',
         ['ai_messages', 'ai_conversations', 'ai_user_memories', 'ai_usage_logs', 'ai_pending_interactions',
          'ai_user_settings'])],
        [('ai_conversations', 'ai_messages', 'one', 'many', 'h'),
         ('ai_conversations', 'ai_user_memories', 'one', 'many', 'h'),
         ('ai_conversations', 'ai_pending_interactions', 'one', 'many', 'v'),
         ('ai_conversations', 'ai_usage_logs', 'one', 'many', 'h', 0.3, 0.0)], n=10)


# -------------------------------------------------------------------------- sơ đồ kiến trúc
def architecture():
    cv = Canvas(13.2, 11.9)
    a = cv.ax
    # người dùng và cụm
    block(cv, 0.2, 0.15, 3.0, 'Người dùng (trình duyệt)', ['Truy cập app và sso qua HTTPS'])
    a.add_patch(Rectangle((0.2, 1.45), 12.8, 8.55, fc='none', ec='#6c8ebf', lw=1.8, ls='--', zorder=1))
    cv.text(12.8, 1.7, 'Cụm Kubernetes k3s, một nút (máy chủ AWS EC2 m7i-flex.large)', ha='right', fontsize=9, fontweight='bold')
    # hàng vào: Ingress -> Frontend -> Gateway
    ing = block(cv, 0.4, 2.0, 3.4, 'Traefik Ingress',
                ['HTTPS, chứng chỉ do cert-manager cấp', 'app: vào Frontend; sso: vào Keycloak'])
    fe = block(cv, 4.5, 2.0, 3.4, 'Frontend (React, Nginx) × 2',
               ['Giao diện người dùng', 'Chuyển tiếp yêu cầu API, WebSocket'])
    gw = block(cv, 8.6, 2.0, 4.2, 'API Gateway (Spring Cloud Gateway) × 2',
               ['Đọc mã đăng nhập từ tiêu đề hoặc cookie', 'Định tuyến tới dịch vụ, giới hạn CORS'])
    cv.line([(1.7, ing[1] - 0.0), (1.7, 1.03)])
    cv.text(2.15, 1.25, 'HTTPS', fontsize=8)
    cv.line([(ing[0] + ing[2], 2.25), (fe[0], 2.25)])
    cv.line([(fe[0] + fe[2], 2.25), (gw[0], 2.25)])
    # thanh nối cổng -> dịch vụ
    SX = [0.4 + i * 2.52 for i in range(5)]
    SW = 2.32
    sy = 4.2
    top = 3.75
    cv.line([(10.7, gw[1] + gw[3]), (10.7, top)])
    cv.line([(SX[0] + SW / 2, top), (SX[-1] + SW / 2, top)])
    cv.text(11.1, 3.55, 'REST', fontsize=8)
    for x in SX:
        cv.line([(x + SW / 2, top), (x + SW / 2, sy)])
    svcs = [
        ('Workspace Service × 1\n(Spring Boot)', ['Quản lý không gian làm việc', 'Thành viên và vai trò', 'Lời mời không gian']),
        ('Work Service × 2\n(Spring Boot)', ['Dự án, công việc, quy trình', 'Giai đoạn, bảng, tiến độ, báo cáo', 'Đóng góp, mẫu dự án',
                                             'GitHub, hộp thư sự kiện, WebSocket']),
        ('Notification Service × 1\n(Spring Boot)', ['Nhận sự kiện từ Kafka', 'Lưu và đẩy thông báo (WebSocket)', 'Gửi thư điện tử']),
        ('AI Service × 1\n(Spring Boot)', ['Hội thoại và bộ nhớ trợ lý', 'Điều phối công cụ, gọi Claude', 'Hạn mức lượt gọi mỗi ngày']),
        ('Identity Service × 2\n(Spring Boot)', ['Đăng ký, đăng nhập, xác thực thư', 'Quên và đặt lại mật khẩu', 'Quản trị người dùng']),
    ]
    bot = [block(cv, x, sy, SW, t, r) for x, (t, r) in zip(SX, svcs)]
    sb = max(b[1] + b[3] for b in bot)
    by = sb + 0.55
    for x, b in zip(SX, bot):
        cv.line([(x + SW / 2, b[1] + b[3]), (x + SW / 2, by)])
    # hạ tầng trong cụm
    a.add_patch(Rectangle((0.4, by), 12.4, 2.85, fc='#f3f9ee', ec=GREEN_E, lw=1.2, zorder=1))
    cv.text(0.65, by + 0.2, 'Hạ tầng trong cụm (volume riêng, sao lưu PostgreSQL hằng ngày)', ha='left', fontsize=9, fontweight='bold')
    infra = [('PostgreSQL', 'datn_main_db, mỗi dịch vụ sở hữu bảng riêng'), ('Apache Kafka', 'topic notification-events'),
             ('Redis', 'khóa, bộ đếm, đẩy WebSocket nhiều bản sao'), ('MinIO', 'tệp đính kèm công việc'),
             ('Keycloak', 'máy chủ định danh, realm datn-realm'), ('Mailpit', 'máy chủ thư (SMTP)')]
    for i, (n, d) in enumerate(infra):
        block(cv, 0.6 + (i % 3) * 4.1, by + 0.45 + (i // 3) * 1.15, 3.8, n, [d])
    # hệ thống ngoài
    ey = 10.25
    a.add_patch(Rectangle((0.2, ey), 12.8, 1.5, fc='#fdf6e8', ec='#d6b656', lw=1.2, zorder=1))
    cv.text(0.45, ey + 0.2, 'Hệ thống ngoài cụm', ha='left', fontsize=9, fontweight='bold')
    ext = [('GitHub', 'OAuth, Webhook, REST API'), ('Claude API', 'mô hình ngôn ngữ cho trợ lý AI'), ('Google', 'đăng nhập qua Keycloak')]
    for i, (n, d) in enumerate(ext):
        block(cv, 0.6 + i * 4.1, ey + 0.45, 3.8, n, [d], fc='#fff2cc', ec='#d6b656')
    cv.save('kien_truc.png')


# ------------------------------------------------------------------------- điều hướng màn hình
def navigation():
    cv = Canvas(11.0, 10.8)

    def node(x, y, w, t, fc=GREEN, ec=GREEN_E):
        cv.ax.add_patch(FancyBboxPatch((x, y), w, 0.66, boxstyle='round,pad=0,rounding_size=0.1', fc=fc, ec=ec, lw=1.2, zorder=3))
        cv.text(x + w / 2, y + 0.33, t, fontsize=8.4, linespacing=1.1, zorder=4)
        return (x, y, w, 0.66)

    def arrow(p0, p1):
        cv.ax.annotate('', xy=p1, xytext=p0, zorder=3, arrowprops=dict(
            arrowstyle='-|>,head_width=0.14,head_length=0.22', fc='black', ec='black', lw=1.1, shrinkA=0, shrinkB=0))

    pub = node(0.3, 0.3, 3.8, 'Trang công khai: giới thiệu, đăng nhập,\nđăng ký, xác thực thư, quên mật khẩu')
    adm = node(6.3, 0.3, 3.8, 'Trang quản trị hệ thống\n(đăng nhập riêng)', fc='#fff2cc', ec='#d6b656')
    wl = node(0.3, 1.75, 3.8, 'Danh sách không gian làm việc')
    ws = node(0.3, 3.2, 3.8, 'Không gian làm việc')
    mem = node(6.3, 3.2, 3.8, 'Thành viên, cài đặt, lời mời,\nthông báo, hồ sơ')
    pj = node(0.3, 4.65, 3.8, 'Danh sách dự án, thư viện mẫu')
    dp = node(0.3, 6.1, 3.8, 'Dự án')
    arrow((2.2, 0.96), (2.2, 1.75))
    arrow((2.2, 2.41), (2.2, 3.2))
    arrow((4.1, 3.53), (6.3, 3.53))
    arrow((2.2, 3.86), (2.2, 4.65))
    arrow((2.2, 5.31), (2.2, 6.1))
    cv.text(8.2, 1.35, 'Quản trị hệ thống dùng\nbộ phiên đăng nhập riêng', fontsize=8, color='#444')
    kids = ['Bảng tiến độ', 'Kho việc và giai đoạn', 'Báo cáo: tiến độ, năng suất,\nluồng trạng thái, đóng góp',
            'Thành viên và quyền', 'Quy trình, trạng thái,\nloại công việc', 'Tích hợp GitHub']
    ys = [4.6 + i * 0.95 for i in range(6)]
    cv.line([(4.1, 6.43), (5.2, 6.43)])
    cv.line([(5.2, ys[0] + 0.33), (5.2, ys[-1] + 0.33)])
    for t, y in zip(kids, ys):
        node(6.3, y, 3.8, t)
        arrow((5.2, y + 0.33), (6.3, y + 0.33))
    cv.save('dieu_huong.png')


# --------------------------------------------------------------------------- sơ đồ hoạt động
def activities():
    A = activity
    A('hd_dang_ky.png', 'Quy trình đăng ký, xác thực thư điện tử', ['Khách vãng lai', 'Hệ thống'], [
        (0, 'Nhập tên đăng nhập, thư điện tử, mật khẩu, họ tên'),
        (1, 'Kiểm tra dữ liệu, tên đăng nhập và thư điện tử chưa dùng'),
        (1, 'Tạo tài khoản ở trạng thái chờ xác thực'),
        (1, 'Gửi thư chứa liên kết xác thực dùng một lần'),
        (0, 'Mở thư, bấm liên kết xác thực'),
        (1, 'Kiểm tra mã còn hiệu lực'),
        (1, 'Kích hoạt tài khoản'),
        (1, 'Thông báo xác thực thành công')])
    A('hd_dang_nhap.png', 'Quy trình đăng nhập', ['Khách vãng lai', 'Hệ thống'], [
        (0, 'Nhập tên đăng nhập hoặc thư điện tử và mật khẩu'),
        (1, 'Xác thực với máy chủ định danh'),
        (1, 'Kiểm tra tài khoản đã xác thực thư'),
        (1, 'Cấp mã truy cập, mã gia hạn; lưu mã truy cập vào cookie'),
        (1, 'Chuyển tới danh sách không gian làm việc')])
    A('hd_tao_du_an.png', 'Quy trình tạo dự án từ mẫu', ['Thành viên không gian', 'Hệ thống'], [
        (0, 'Chọn tạo dự án và chọn một mẫu'),
        (1, 'Hiển thị bản xem trước và kết quả kiểm tra toàn vẹn của mẫu'),
        (0, 'Tùy chỉnh nhanh trạng thái, loại, giai đoạn, công việc'),
        (0, 'Nhập tên, mã dự án, ngày bắt đầu và bấm tạo'),
        (1, 'Tính độ dời ngày so với mốc gốc của mẫu'),
        (1, 'Nhân bản trong một giao dịch, áp tùy chỉnh, dời mốc thời gian'),
        (1, 'Kiểm tra toàn vẹn kết quả'),
        (1, 'Báo số bản ghi đã tạo, chuyển vào dự án mới')])
    A('hd_tao_cong_viec.png', 'Quy trình tạo và giao công việc', ['Thành viên dự án', 'Hệ thống'], [
        (0, 'Chọn loại, nhập tiêu đề và các thuộc tính'),
        (1, 'Kiểm tra quyền tạo và quan hệ cha–con theo ba tầng'),
        (1, 'Cấp mã, đặt trạng thái khởi tạo, xếp thẻ vào cuối danh sách'),
        (1, 'Lưu công việc và ghi nhật ký'),
        (0, 'Chọn người thực hiện'),
        (1, 'Kiểm tra quyền giao việc và người được giao thuộc dự án'),
        (1, 'Lưu, ghi lịch sử người thực hiện'),
        (1, 'Ghi sự kiện cùng giao dịch, báo cho người được giao')])
    A('hd_lien_ket.png', 'Quy trình liên kết công việc', ['Thành viên dự án', 'Hệ thống'], [
        (0, 'Mở công việc nguồn, chọn Thêm liên kết'),
        (0, 'Chọn loại liên kết và công việc đích'),
        (1, 'Kiểm tra điều kiện hợp lệ của liên kết'),
        (1, 'Tìm đường đi từ đích về nguồn để phát hiện vòng lặp'),
        (1, 'Lưu một liên kết, ghi nhật ký ở cả hai công việc'),
        (1, 'Hiển thị liên kết hai chiều, báo việc bị chặn')])
    A('hd_chuyen_trang_thai.png', 'Quy trình chuyển trạng thái và xác nhận hoàn thành',
      ['Thành viên dự án', 'Hệ thống', 'Quản trị viên dự án'], [
        (0, 'Mở chi tiết công việc hoặc kéo thẻ sang cột khác'),
        (1, 'Liệt kê bước chuyển hợp lệ đã lọc theo điều kiện'),
        (0, 'Chọn một bước chuyển'),
        (1, 'Kiểm tra bộ kiểm tra, việc chặn, việc con, giới hạn việc đang làm'),
        (1, 'Đích là nhóm Hoàn thành: tạo yêu cầu Tạm hoàn thành, giữ nguyên trạng thái'),
        (2, 'Xem danh sách chờ, chọn Xác nhận'),
        (1, 'Chạy lại bước chuyển đã lưu, đưa việc sang Hoàn thành'),
        (1, 'Ghi điểm đóng góp, báo cho người gửi yêu cầu')], wrap=24)
    A('hd_bao_cao.png', 'Quy trình bảng tiến độ và báo cáo tiến độ', ['Thành viên dự án', 'Hệ thống'], [
        (0, 'Mở Bảng tiến độ'),
        (1, 'Hiển thị thẻ theo cột, số việc từng cột so với giới hạn'),
        (0, 'Kéo thẻ sang cột khác'),
        (1, 'Thực hiện bước chuyển trạng thái, kiểm tra giới hạn việc đang làm'),
        (0, 'Mở trang Báo cáo, chọn giai đoạn'),
        (1, 'Chọn nguồn số liệu: bản chụp lúc đóng hoặc phát lại nhật ký'),
        (1, 'Hiển thị biểu đồ tiến độ giai đoạn, năng suất, luồng trạng thái')])
    A('hd_thong_bao.png', 'Quy trình nhận thông báo', ['Người dùng', 'Hệ thống'], [
        (1, 'Ghi sự kiện cùng giao dịch với nghiệp vụ'),
        (1, 'Tiến trình nền đẩy sự kiện lên Kafka mỗi giây'),
        (1, 'Bỏ người thao tác, áp cài đặt cá nhân, dựng nội dung, lưu và bỏ trùng'),
        (1, 'Đẩy thông báo qua WebSocket, gửi thư với việc quan trọng'),
        (0, 'Thấy số trên chuông tăng, mở bảng thông báo'),
        (0, 'Bấm vào một thông báo'),
        (1, 'Đánh dấu đã đọc, chuyển tới công việc liên quan')])
    A('hd_github.png', 'Quy trình tích hợp GitHub', ['Quản trị viên dự án', 'Hệ thống', 'GitHub'], [
        (0, 'Bấm Kết nối với GitHub'),
        (1, 'Chuyển sang trang cấp quyền kèm tham số được ký'),
        (2, 'Người dùng đồng ý, GitHub trả mã về hệ thống'),
        (1, 'Kiểm tra tham số, đổi lấy token và lưu đã mã hóa'),
        (0, 'Chọn kho, nhánh chính, tùy chọn tự động'),
        (1, 'Đăng ký kênh nhận sự kiện kèm khóa bí mật'),
        (2, 'Gửi sự kiện yêu cầu hợp nhất chứa mã công việc'),
        (1, 'Xác thực chữ ký, gắn vào công việc, chuyển sang đang xem xét'),
        (2, 'Gửi sự kiện đã gộp có từ khóa đóng việc'),
        (1, 'Chuyển công việc sang Hoàn thành, đóng Issue tương ứng')], wrap=24)
    A('hd_tro_ly_ai.png', 'Quy trình trò chuyện với trợ lý AI', ['Thành viên dự án', 'Hệ thống'], [
        (0, 'Nhập câu hỏi cho trợ lý'),
        (1, 'Kiểm tra hạn mức ngày, nạp ngữ cảnh trang, lịch sử và bộ nhớ'),
        (1, 'Trợ lý suy luận, gọi công cụ tra cứu và nhận kết quả'),
        (1, 'Cần thay đổi dữ liệu: hiện thẻ xác nhận thao tác'),
        (0, 'Duyệt thẻ xác nhận'),
        (1, 'Thực hiện thao tác qua dịch vụ công việc, có kiểm tra quyền'),
        (1, 'Truyền câu trả lời về từng phần, lưu hội thoại')])


if __name__ == '__main__':
    what = sys.argv[1:] or ['act', 'arch', 'cls', 'er', 'nav']
    if 'act' in what: activities()
    if 'arch' in what: architecture()
    if 'cls' in what: class_diagrams_all()
    if 'er' in what: er_diagrams()
    if 'nav' in what: navigation()
