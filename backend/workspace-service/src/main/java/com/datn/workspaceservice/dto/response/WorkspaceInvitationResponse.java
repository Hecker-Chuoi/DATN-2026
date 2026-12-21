package com.datn.workspaceservice.dto.response;

import com.datn.workspaceservice.enums.InvitationStatus;
import com.datn.workspaceservice.enums.WorkspaceRole;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Builder
public class WorkspaceInvitationResponse {
    private UUID id;
    private UUID workspaceId;
    private String workspaceName;
    private WorkspaceRole role;
    private UUID invitedBy;
    private String inviterName;
    private UUID inviteeUserId;
    private String inviteeName;
    private String inviteeEmail;
    private InvitationStatus status;
    /** true: mời theo email, người nhận chưa có tài khoản / chưa chấp nhận nên chưa gắn user id. */
    private boolean pendingSignup;
    /** Hạn của lời mời theo email; null = không hết hạn. */
    private LocalDateTime expiresAt;
    private LocalDateTime createdAt;
}
