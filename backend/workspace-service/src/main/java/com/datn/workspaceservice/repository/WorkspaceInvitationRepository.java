package com.datn.workspaceservice.repository;

import com.datn.workspaceservice.entity.WorkspaceInvitation;
import com.datn.workspaceservice.enums.InvitationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkspaceInvitationRepository extends JpaRepository<WorkspaceInvitation, UUID> {

    List<WorkspaceInvitation> findByInviteeUserIdAndStatusOrderByCreatedAtDesc(UUID inviteeUserId, InvitationStatus status);

    List<WorkspaceInvitation> findByWorkspaceIdAndStatusOrderByCreatedAtDesc(UUID workspaceId, InvitationStatus status);

    boolean existsByWorkspaceIdAndInviteeUserIdAndStatus(UUID workspaceId, UUID inviteeUserId, InvitationStatus status);

    /** Lời mời theo email chưa gắn với tài khoản nào (invitee_user_id null). {@code email} phải là chữ thường. */
    @Query("""
            SELECT i FROM WorkspaceInvitation i
            WHERE i.inviteeUserId IS NULL AND i.status = :status AND LOWER(i.inviteeEmail) = :email
            ORDER BY i.createdAt DESC
            """)
    List<WorkspaceInvitation> findUnclaimedByEmail(@Param("email") String email, @Param("status") InvitationStatus status);

    /** Lời mời theo email đang chờ của một workspace cho đúng email này. {@code email} phải là chữ thường. */
    @Query("""
            SELECT i FROM WorkspaceInvitation i
            WHERE i.workspaceId = :workspaceId AND i.status = :status AND LOWER(i.inviteeEmail) = :email
            """)
    Optional<WorkspaceInvitation> findByWorkspaceAndEmail(@Param("workspaceId") UUID workspaceId,
                                                          @Param("email") String email,
                                                          @Param("status") InvitationStatus status);

    /**
     * Số lời mời theo email còn hiệu lực của workspace (chặn dùng hệ thống để gửi mail hàng loạt).
     * Lời mời đã quá hạn không tính.
     */
    @Query("""
            SELECT COUNT(i) FROM WorkspaceInvitation i
            WHERE i.workspaceId = :workspaceId AND i.status = :status AND i.inviteeUserId IS NULL
              AND (i.expiresAt IS NULL OR i.expiresAt > :now)
            """)
    long countActiveUnclaimed(@Param("workspaceId") UUID workspaceId,
                              @Param("status") InvitationStatus status,
                              @Param("now") java.time.LocalDateTime now);
}
