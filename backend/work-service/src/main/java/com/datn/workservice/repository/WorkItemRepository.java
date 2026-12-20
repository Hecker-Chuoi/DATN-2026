package com.datn.workservice.repository;

import com.datn.workservice.dto.model.ProgressRow;
import com.datn.workservice.dto.model.WorkloadRow;
import com.datn.workservice.entity.WorkItem;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkItemRepository extends JpaRepository<WorkItem, UUID>, JpaSpecificationExecutor<WorkItem> {
    Optional<WorkItem> findByCode(String code);
    Optional<WorkItem> findByProjectIdAndCode(UUID projectId, String code);
    List<WorkItem> findByProjectId(UUID projectId);
    Page<WorkItem> findByProjectId(UUID projectId, Pageable pageable);
    List<WorkItem> findBySprintId(UUID sprintId);
    List<WorkItem> findBySprintIdOrderByRankAsc(UUID sprintId);
    List<WorkItem> findByProjectIdAndSprintIdIsNull(UUID projectId);
    List<WorkItem> findByParentId(UUID parentId);
    List<WorkItem> findByParentIdAndDeletedAtIsNull(UUID parentId);
    boolean existsByParentIdAndDeletedAtIsNull(UUID parentId);

    /**
     * Khoá dòng công việc (SELECT ... FOR UPDATE) để các thao tác chia điểm ước lượng
     * cho cùng một công việc cha chạy tuần tự, tránh hai request đồng thời cùng vượt tổng điểm.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT wi FROM WorkItem wi WHERE wi.id = :id")
    Optional<WorkItem> findByIdForUpdate(@Param("id") UUID id);
    List<WorkItem> findByParentIdIn(List<UUID> parentIds);
    List<WorkItem> findByProjectIdAndDeletedAtIsNull(UUID projectId);
    List<WorkItem> findBySprintIdAndDeletedAtIsNull(UUID sprintId);
    List<WorkItem> findByProjectIdAndStatusId(UUID projectId, UUID statusId);
    List<WorkItem> findByAssigneeId(UUID assigneeId);
    List<WorkItem> findByReporterId(UUID reporterId);
    long countByProjectId(UUID projectId);
    long countBySprintId(UUID sprintId);
    long countBySprintIdAndStatusId(UUID sprintId, UUID statusId);
    boolean existsByTypeId(UUID typeId);
    long countByTypeId(UUID typeId);
    long countByStatusId(UUID statusId);

    // --- Giai doan 6: bien the loc soft-delete + truy van theo lo cho Board/Backlog/Report ---
    List<WorkItem> findBySprintIdAndDeletedAtIsNullOrderByRankAsc(UUID sprintId);
    List<WorkItem> findBySprintIdInAndDeletedAtIsNull(Collection<UUID> sprintIds);
    List<WorkItem> findByProjectIdAndSprintIdIsNullAndDeletedAtIsNullOrderByRankAsc(UUID projectId);
    List<WorkItem> findByParentIdInAndDeletedAtIsNull(Collection<UUID> parentIds);
    long countBySprintIdAndDeletedAtIsNull(UUID sprintId);
    long countBySprintIdAndStatusIdInAndDeletedAtIsNull(UUID sprintId, Collection<UUID> statusIds);

    @Query("SELECT wi FROM WorkItem wi WHERE wi.projectId = :projectId AND wi.deletedAt IS NULL "
            + "AND wi.statusId IN :statusIds ORDER BY wi.rank ASC")
    List<WorkItem> findActiveByProjectIdAndStatusIdIn(@Param("projectId") UUID projectId,
                                                      @Param("statusIds") Collection<UUID> statusIds);

    @Query("SELECT COUNT(wi) FROM WorkItem wi WHERE wi.projectId = :projectId AND wi.deletedAt IS NULL "
            + "AND wi.statusId IN :statusIds")
    long countActiveByProjectIdAndStatusIdIn(@Param("projectId") UUID projectId,
                                             @Param("statusIds") Collection<UUID> statusIds);

    @Query("SELECT wi FROM WorkItem wi WHERE wi.projectId = :projectId AND wi.deletedAt IS NULL ORDER BY wi.rank ASC")
    List<WorkItem> findActiveByProjectIdOrderByRankAsc(@Param("projectId") UUID projectId);

    List<WorkItem> findByAssigneeIdAndDeletedAtIsNull(UUID assigneeId);
    /**
     * Quản lý tiến độ: một truy vấn projection cho cả lô dự án (Tổng quan dùng 1 id, danh sách dự án ≤ 50 id).
     * Chỉ lấy các cột cần cho phép tính, không nạp description / custom_fields.
     */
    @Query("""
            SELECT new com.datn.workservice.dto.model.ProgressRow(
                wi.id, wi.projectId, wi.code, wi.summary, wi.parentId,
                t.id, t.name, t.hierarchyLevel, s.category, wi.resolution,
                wi.priority, wi.assigneeId, wi.storyPoints,
                wi.dueDate, wi.resolvedAt, wi.createdAt, wi.sprintId)
            FROM WorkItem wi
            JOIN WorkItemType t ON t.id = wi.typeId
            JOIN Status s ON s.id = wi.statusId
            WHERE wi.projectId IN :projectIds AND wi.deletedAt IS NULL
            """)
    List<ProgressRow> findProgressRows(@Param("projectIds") Collection<UUID> projectIds);

    /** Phân tích nguy cơ chậm tiến độ theo thành viên: projection gọn của một dự án. */
    @Query("""
            SELECT new com.datn.workservice.dto.model.WorkloadRow(
                wi.id, wi.code, wi.summary, t.hierarchyLevel, s.name, s.category, wi.resolution,
                wi.priority, wi.assigneeId, wi.storyPoints,
                wi.originalEstimateSeconds, wi.remainingEstimateSeconds, wi.timeSpentSeconds,
                wi.dueDate, wi.resolvedAt)
            FROM WorkItem wi
            JOIN WorkItemType t ON t.id = wi.typeId
            JOIN Status s ON s.id = wi.statusId
            WHERE wi.projectId = :projectId AND wi.deletedAt IS NULL
            """)
    List<WorkloadRow> findWorkloadRows(@Param("projectId") UUID projectId);
}
