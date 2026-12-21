package com.datn.workservice.entity;

import com.datn.workservice.enums.InvitationStatus;
import com.datn.workservice.enums.InvitationType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Lời mời tham gia dự án (PROJECT). Người được mời phải chấp nhận thì mới trở thành thành viên.
 * user id luôn là Keycloak sub (giống role_assignments).
 * <p>
 * Mời người CHƯA có tài khoản: {@code inviteeUserId} = null, chỉ có {@code inviteeEmail}.
 * Khi người đó đăng ký xong và chấp nhận, service gán {@code inviteeUserId} = sub của họ.
 */
@Entity
@Table(name = "invitations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Invitation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private InvitationType type = InvitationType.PROJECT;

    /** projects.id */
    @Column(name = "target_id", nullable = false)
    private UUID targetId;

    /** Null khi mời theo email người chưa có tài khoản. */
    @Column(name = "invitee_user_id")
    private UUID inviteeUserId;

    /** Email được mời, lưu chữ thường. Chỉ có với lời mời theo email. */
    @Column(name = "invitee_email")
    private String inviteeEmail;

    /** Hạn của lời mời theo email; null = không hết hạn. */
    @Column(name = "expires_at")
    private LocalDateTime expiresAt;

    @Column(name = "invited_by", nullable = false)
    private UUID invitedBy;

    /** project_roles.id khi type = PROJECT */
    @Column(name = "project_role_id")
    private UUID projectRoleId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private InvitationStatus status = InvitationStatus.PENDING;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "responded_at")
    private LocalDateTime respondedAt;
}
