package com.datn.workservice.dto.response;

import com.datn.workservice.enums.InvitationStatus;
import com.datn.workservice.enums.InvitationType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvitationResponse {
    private UUID id;
    private InvitationType type;
    private UUID targetId;
    /** Tên dự án */
    private String targetName;
    /** Workspace chứa dự án, để FE mở đúng nơi sau khi chấp nhận */
    private UUID workspaceId;
    /** Tên project role với PROJECT */
    private String roleName;
    private InvitationStatus status;
    private UUID invitedBy;
    private String inviterName;
    private UUID inviteeUserId;
    private String inviteeName;
    private String inviteeEmail;
    /** true: mời theo email, người nhận chưa có tài khoản / chưa chấp nhận nên chưa gắn user id. */
    private boolean pendingSignup;
    /** Hạn của lời mời theo email; null = không hết hạn. */
    private LocalDateTime expiresAt;
    private LocalDateTime createdAt;
    private LocalDateTime respondedAt;
}
