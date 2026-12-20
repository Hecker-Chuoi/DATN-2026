-- Bỏ từ khoá hoàn thành PR (V16): merge PR vào nhánh đích thì Task tự chuyển theo quyền người merge
-- (Admin dự án -> Hoàn thành, thành viên -> yêu cầu "Tạm hoàn thành" chờ duyệt), không cần ghi "Closes ..." trong PR.
ALTER TABLE project_github_repos DROP COLUMN IF EXISTS pr_close_keywords;
