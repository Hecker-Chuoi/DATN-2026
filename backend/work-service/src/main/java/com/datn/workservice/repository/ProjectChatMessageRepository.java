package com.datn.workservice.repository;

import com.datn.workservice.entity.ProjectChatMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface ProjectChatMessageRepository extends JpaRepository<ProjectChatMessage, UUID> {

    /** Tin mới nhất trước; bỏ tin đã xoá. */
    @Query("SELECT m FROM ProjectChatMessage m WHERE m.projectId = :projectId AND m.deletedAt IS NULL ORDER BY m.createdAt DESC")
    List<ProjectChatMessage> findLatest(@Param("projectId") UUID projectId, Pageable pageable);

    /** Các tin cũ hơn mốc, mới nhất trước (kéo lên để xem lịch sử). */
    @Query("SELECT m FROM ProjectChatMessage m WHERE m.projectId = :projectId AND m.deletedAt IS NULL AND m.createdAt < :before ORDER BY m.createdAt DESC")
    List<ProjectChatMessage> findBefore(@Param("projectId") UUID projectId, @Param("before") LocalDateTime before, Pageable pageable);

    /** Các tin mới hơn mốc, cũ nhất trước (bắt kịp tin vừa đến). */
    @Query("SELECT m FROM ProjectChatMessage m WHERE m.projectId = :projectId AND m.deletedAt IS NULL AND m.createdAt > :after ORDER BY m.createdAt ASC")
    List<ProjectChatMessage> findAfter(@Param("projectId") UUID projectId, @Param("after") LocalDateTime after, Pageable pageable);

    /** Đếm tin chưa đọc: của người khác, sau mốc đã đọc, chưa xoá. */
    @Query("SELECT COUNT(m) FROM ProjectChatMessage m WHERE m.projectId = :projectId AND m.deletedAt IS NULL AND m.senderId <> :userId AND m.createdAt > :since")
    long countUnread(@Param("projectId") UUID projectId, @Param("userId") UUID userId, @Param("since") LocalDateTime since);
}
