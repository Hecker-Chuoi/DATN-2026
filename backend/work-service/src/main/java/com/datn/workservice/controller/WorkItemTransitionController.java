package com.datn.workservice.controller;

import com.datn.common.dto.ApiResponse;
import com.datn.workservice.dto.request.ExecuteTransitionRequest;
import com.datn.workservice.dto.response.AvailableTransitionResponse;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.security.SecurityUtils;
import com.datn.workservice.service.WorkflowEngineService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.security.RequireTaskPermission;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/work/work-items/{id}/transitions")
@RequiredArgsConstructor
public class WorkItemTransitionController {

    /**
     * ──────────────────────────── DANH SÁCH API ────────────────────────────
     * GET  /api/v1/work/work-items/{id}/transitions                : Lấy các bước chuyển khả dụng từ trạng thái hiện tại
     * POST /api/v1/work/work-items/{id}/transitions/{transitionId} : Thực hiện chuyển trạng thái theo transitionId trên path
     * POST /api/v1/work/work-items/{id}/transitions                : Thực hiện chuyển trạng thái (transitionId trong body)
     * ────────────────────────────────────────────────────────────────────────
     */

    private final WorkflowEngineService workflowEngineService;

    /**
     * Lấy danh sách các bước chuyển khả dụng từ trạng thái hiện tại của công việc,
     * được đánh giá dựa trên người dùng đã xác thực.
     */
    @GetMapping
    @RequireTaskPermission(PermissionKey.PROJECT_VIEW)
    public ResponseEntity<ApiResponse<List<AvailableTransitionResponse>>> getAvailableTransitions(
            @PathVariable("id") UUID workItemId
    ) {
        UUID currentUserId = SecurityUtils.getCurrentUserIdOptional().orElse(null);
        List<AvailableTransitionResponse> transitions =
                currentUserId != null && !workflowEngineService.canChangeStatus(workItemId, currentUserId)
                        ? List.of()
                        : workflowEngineService.getAvailableTransitions(workItemId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(transitions));
    }

    /**
     * Thực hiện bước chuyển trạng thái theo transitionId truyền trên đường dẫn (path).
     */
    @PostMapping("/{transitionId}")
    @RequireTaskPermission(PermissionKey.ISSUE_TRANSITION)
    public ResponseEntity<ApiResponse<WorkItem>> executeTransitionById(
            @PathVariable("id") UUID workItemId,
            @PathVariable("transitionId") UUID transitionId,
            @RequestBody(required = false) ExecuteTransitionRequest request
    ) {
        UUID currentUserId = SecurityUtils.getCurrentUserId();
        if (request == null) {
            request = ExecuteTransitionRequest.builder().transitionId(transitionId).build();
        } else if (request.getTransitionId() == null) {
            request.setTransitionId(transitionId);
        }
        workflowEngineService.assertCanChangeStatus(workItemId, currentUserId);
        WorkItem updated = workflowEngineService.executeTransition(workItemId, transitionId, request, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(updated, "Chuyển trạng thái công việc thành công"));
    }

    /**
     * Thực hiện bước chuyển trạng thái với transitionId được truyền trong body của request.
     */
    @PostMapping
    @RequireTaskPermission(PermissionKey.ISSUE_TRANSITION)
    public ResponseEntity<ApiResponse<WorkItem>> executeTransition(
            @PathVariable("id") UUID workItemId,
            @Valid @RequestBody ExecuteTransitionRequest request
    ) {
        UUID currentUserId = SecurityUtils.getCurrentUserId();
        workflowEngineService.assertCanChangeStatus(workItemId, currentUserId);
        WorkItem updated = workflowEngineService.executeTransition(workItemId, request.getTransitionId(), request, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(updated, "Chuyển trạng thái công việc thành công"));
    }
}
