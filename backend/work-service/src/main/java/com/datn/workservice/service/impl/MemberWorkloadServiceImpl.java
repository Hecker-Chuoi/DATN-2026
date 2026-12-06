package com.datn.workservice.service.impl;

import com.datn.common.dto.ApiResponse;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.client.IdentityClient;
import com.datn.workservice.client.dto.UserResponse;
import com.datn.workservice.dto.response.MemberWorkloadResponse;
import com.datn.workservice.entity.Project;
import com.datn.workservice.enums.WorkloadRisk;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.service.MemberWorkloadService;
import com.datn.workservice.service.progress.MemberWorkloadAnalyzer;
import com.datn.workservice.service.progress.MemberWorkloadAnalyzer.MemberWorkload;
import com.datn.workservice.service.progress.MemberWorkloadAnalyzer.WorkloadAnalysis;
import com.datn.workservice.service.progress.ProgressProperties;
import com.datn.workservice.service.progress.WorkloadProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class MemberWorkloadServiceImpl implements MemberWorkloadService {

    private final ProjectRepository projectRepository;
    private final WorkItemRepository workItemRepository;
    private final IdentityClient identityClient;
    private final MemberWorkloadAnalyzer analyzer;
    private final ProgressProperties progressProps;
    private final WorkloadProperties props;

    @Override
    @Transactional(readOnly = true)
    public MemberWorkloadResponse getMemberWorkload(UUID projectId) {
        Project project = projectRepository.findById(projectId)
                .filter(p -> p.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án với ID: " + projectId));

        LocalDate today = LocalDate.now(progressProps.zone());
        LocalDate projectStart = project.getStartDate() != null ? project.getStartDate()
                : project.getCreatedAt() != null ? project.getCreatedAt().toLocalDate() : null;

        WorkloadAnalysis analysis = analyzer.analyze(workItemRepository.findWorkloadRows(projectId), today, projectStart);

        Map<UUID, String> names = fetchNames(analysis.members().stream().map(MemberWorkload::userId).toList());
        List<MemberWorkload> members = analysis.members().stream()
                .map(m -> m.toBuilder().displayName(names.get(m.userId())).build())
                .toList();

        return MemberWorkloadResponse.builder()
                .projectId(projectId)
                .template(Boolean.TRUE.equals(project.getIsTemplate()))
                .asOf(today)
                .unit("STORY_POINTS")
                .thresholds(thresholds())
                .summary(summary(members))
                .unassigned(analysis.unassigned())
                .members(members)
                .build();
    }

    private static MemberWorkloadResponse.Summary summary(List<MemberWorkload> members) {
        int atRisk = 0, overdue = 0, high = 0, unestimated = 0, noDue = 0, active = 0;
        BigDecimal remaining = BigDecimal.ZERO;
        for (MemberWorkload m : members) {
            if (m.openItems() > 0) active++;
            if (m.level() == WorkloadRisk.OVERDUE || m.level() == WorkloadRisk.HIGH) atRisk++;
            overdue += m.overdueItems();
            high += m.highRiskItems();
            unestimated += m.unestimatedItems();
            noDue += m.noDueDateItems();
            remaining = remaining.add(m.remainingPoints());
        }
        return new MemberWorkloadResponse.Summary(active, atRisk, overdue, high, unestimated, noDue, remaining);
    }

    private Map<String, Object> thresholds() {
        Map<String, Object> t = new LinkedHashMap<>();
        t.put("watchRatio", props.watchRatio());
        t.put("highRatio", props.highRatio());
        t.put("historyDays", props.historyDays());
        t.put("minHistoryItems", props.minHistoryItems());
        t.put("defaultPointsPerDay", props.defaultPointsPerDay());
        t.put("notStartedWarnDays", props.notStartedWarnDays());
        return t;
    }

    /** Tên hiển thị; lỗi identity-service chỉ làm mất tên, không làm hỏng phân tích. */
    private Map<UUID, String> fetchNames(List<UUID> userIds) {
        if (userIds.isEmpty()) return Map.of();
        Map<UUID, String> out = new HashMap<>();
        try {
            ApiResponse<List<UserResponse>> res = identityClient.getUsersByIds(new ArrayList<>(userIds));
            if (res == null || res.getData() == null) return out;
            for (UserResponse u : res.getData()) {
                String name = displayName(u);
                if (name == null) continue;
                // work-service lưu Keycloak sub; identity có id riêng: ghi cả hai khóa.
                if (u.getId() != null) out.putIfAbsent(u.getId(), name);
                if (u.getKeycloakId() != null) {
                    try {
                        out.putIfAbsent(UUID.fromString(u.getKeycloakId()), name);
                    } catch (IllegalArgumentException ignored) {
                        // keycloakId không phải UUID: bỏ qua
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Không lấy được tên thành viên cho phân tích khối lượng: {}", e.getMessage());
        }
        return out;
    }

    private static String displayName(UserResponse u) {
        String first = u.getFirstName() == null ? "" : u.getFirstName().trim();
        String last = u.getLastName() == null ? "" : u.getLastName().trim();
        String full = (first + " " + last).trim();
        if (!full.isEmpty()) return full;
        return u.getUsername();
    }
}
