-- Thành viên không còn quyền giao việc cho người khác (vẫn tự nhận việc đang trống).
DELETE FROM permission_scheme_entries e
USING project_roles r
WHERE e.role_id = r.id
  AND r.name = 'MEMBER'
  AND e.permission_key = 'ISSUE_ASSIGN';
