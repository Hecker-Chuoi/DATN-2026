package com.datn.workservice.repository;

import com.datn.workservice.entity.Invitation;
import com.datn.workservice.enums.InvitationStatus;
import com.datn.workservice.enums.InvitationType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface InvitationRepository extends JpaRepository<Invitation, UUID> {
    List<Invitation> findByInviteeUserIdAndStatusOrderByCreatedAtDesc(UUID inviteeUserId, InvitationStatus status);
    List<Invitation> findByTypeAndTargetIdAndStatusOrderByCreatedAtDesc(InvitationType type, UUID targetId, InvitationStatus status);
    boolean existsByTypeAndTargetIdAndInviteeUserIdAndStatus(InvitationType type, UUID targetId, UUID inviteeUserId, InvitationStatus status);

    /** Lời mời theo email chưa gắn với tài khoản nào (invitee_user_id null). {@code email} phải là chữ thường. */
    @Query("""
            SELECT i FROM Invitation i
            WHERE i.inviteeUserId IS NULL AND i.status = :status AND LOWER(i.inviteeEmail) = :email
            ORDER BY i.createdAt DESC
            """)
    List<Invitation> findUnclaimedByEmail(@Param("email") String email, @Param("status") InvitationStatus status);

    /** Lời mời đang chờ của một dự án cho đúng email này. {@code email} phải là chữ thường. */
    @Query("""
            SELECT i FROM Invitation i
            WHERE i.type = :type AND i.targetId = :targetId AND i.status = :status AND LOWER(i.inviteeEmail) = :email
            """)
    Optional<Invitation> findByTargetAndEmail(@Param("type") InvitationType type,
                                              @Param("targetId") UUID targetId,
                                              @Param("email") String email,
                                              @Param("status") InvitationStatus status);

    /**
     * Số lời mời theo email còn hiệu lực của một dự án (chặn dùng hệ thống để gửi mail hàng loạt).
     * Lời mời đã quá hạn không tính.
     */
    @Query("""
            SELECT COUNT(i) FROM Invitation i
            WHERE i.type = :type AND i.targetId = :targetId AND i.status = :status AND i.inviteeUserId IS NULL
              AND (i.expiresAt IS NULL OR i.expiresAt > :now)
            """)
    long countActiveUnclaimed(@Param("type") InvitationType type,
                              @Param("targetId") UUID targetId,
                              @Param("status") InvitationStatus status,
                              @Param("now") LocalDateTime now);
}
