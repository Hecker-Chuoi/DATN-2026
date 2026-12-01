package com.datn.workspaceservice.service.impl;

import com.datn.workspaceservice.dto.request.SeedWorkspaceRequest;
import com.datn.workspaceservice.entity.Workspace;
import com.datn.workspaceservice.entity.WorkspaceMember;
import com.datn.workspaceservice.enums.WorkspaceRole;
import com.datn.workspaceservice.repository.WorkspaceMemberRepository;
import com.datn.workspaceservice.repository.WorkspaceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Seed workspace cố định cho môi trường dev / kiểm thử (gọi từ work-service lúc khởi động).
 * Idempotent theo slug: workspace đã có thì chỉ bổ sung thành viên còn thiếu, không đổi vai trò sẵn có
 * và hồi phục workspace nếu đang nằm trong thùng rác.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class WorkspaceSeedService {

    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;

    @Transactional
    public UUID seed(SeedWorkspaceRequest request) {
        Workspace workspace = workspaceRepository.findBySlug(request.getSlug().trim().toLowerCase())
                .orElseGet(() -> workspaceRepository.save(Workspace.builder()
                        .name(request.getName().trim())
                        .slug(request.getSlug().trim().toLowerCase())
                        .description(request.getDescription())
                        .createdBy(request.getCreatedBy())
                        .build()));

        if (workspace.getDeletedAt() != null) {
            workspace.setDeletedAt(null);
            workspaceRepository.save(workspace);
        }

        for (SeedWorkspaceRequest.Member m : request.getMembers()) {
            if (memberRepository.existsByWorkspaceIdAndUserId(workspace.getId(), m.getUserId())) {
                continue;
            }
            memberRepository.save(WorkspaceMember.builder()
                    .workspaceId(workspace.getId())
                    .userId(m.getUserId())
                    .role(WorkspaceRole.valueOf(m.getRole().trim().toUpperCase()))
                    .invitedBy(request.getCreatedBy())
                    .build());
        }
        log.info("Seed workspace '{}' (id={}) xong", workspace.getSlug(), workspace.getId());
        return workspace.getId();
    }
}
