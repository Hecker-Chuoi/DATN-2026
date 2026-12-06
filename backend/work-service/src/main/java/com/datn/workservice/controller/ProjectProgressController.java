package com.datn.workservice.controller;

import com.datn.common.dto.ApiResponse;
import com.datn.workservice.dto.response.MemberWorkloadResponse;
import com.datn.workservice.dto.response.ProjectProgressBriefResponse;
import com.datn.workservice.dto.response.ProjectProgressResponse;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.security.RequireProjectPermission;
import com.datn.workservice.service.MemberWorkloadService;
import com.datn.workservice.service.ProjectProgressService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Quản lý tiến độ: tab Tổng quan và thẻ dự án (tài liệu 3 §5.2). */
@RestController
@RequestMapping("/api/v1/work")
@RequiredArgsConstructor
public class ProjectProgressController {

    private final ProjectProgressService progressService;
    private final MemberWorkloadService memberWorkloadService;

    @GetMapping("/projects/{projectId}/progress")
    @RequireProjectPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<ProjectProgressResponse>> getProgress(@PathVariable UUID projectId) {
        return ResponseEntity.ok(ApiResponse.success(progressService.getProgress(projectId)));
    }

    /** Phân tích tiến độ và cảnh báo nguy cơ chậm tiến độ của thành viên (tab Báo cáo). */
    @GetMapping("/projects/{projectId}/progress/members")
    @RequireProjectPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<MemberWorkloadResponse>> getMemberWorkload(@PathVariable UUID projectId) {
        return ResponseEntity.ok(ApiResponse.success(memberWorkloadService.getMemberWorkload(projectId)));
    }

    /**
     * Lô cho danh sách dự án. Không gắn @RequireProjectPermission vì có nhiều projectId;
     * service tự lọc theo PROJECT_VIEW (BR-PA02) và trả 400 khi quá 50 id.
     * Đường dẫn là /progress/projects để không đụng nhánh /projects/{projectId}.
     */
    @GetMapping("/progress/projects")
    public ResponseEntity<ApiResponse<List<ProjectProgressBriefResponse>>> getBriefs(
            @RequestParam(value = "ids", required = false) List<UUID> ids) {
        return ResponseEntity.ok(ApiResponse.success(progressService.getBriefs(ids)));
    }
}
