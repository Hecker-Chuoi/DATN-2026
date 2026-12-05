package com.datn.workservice.service;

import com.datn.workservice.dto.response.MyWorkItemResponse;
import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.Status;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.StatusRepository;
import com.datn.workservice.repository.WorkItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MyWorkService {

    private final WorkItemRepository workItemRepository;
    private final ProjectRepository projectRepository;
    private final StatusRepository statusRepository;
    private final ProjectMemberService projectMemberService;

    @Transactional(readOnly = true)
    public List<MyWorkItemResponse> getAssignedTo(UUID userId, UUID workspaceId) {
        List<WorkItem> items = workItemRepository.findByAssigneeIdAndDeletedAtIsNull(userId);
        Map<UUID, Project> projects = projectRepository
                .findAllById(items.stream().map(WorkItem::getProjectId).distinct().toList())
                .stream()
                .filter(p -> p.getDeletedAt() == null && !Boolean.TRUE.equals(p.getIsTemplate()))
                .filter(p -> workspaceId == null || workspaceId.equals(p.getWorkspaceId()))
                .filter(p -> projectMemberService.hasPermission(p.getId(), userId, PermissionKey.PROJECT_VIEW))
                .collect(Collectors.toMap(Project::getId, Function.identity()));
        Map<UUID, Status> statuses = statusRepository
                .findAllById(items.stream().map(WorkItem::getStatusId).distinct().toList())
                .stream()
                .collect(Collectors.toMap(Status::getId, Function.identity()));

        return items.stream()
                .filter(i -> projects.containsKey(i.getProjectId()))
                .map(i -> {
                    Status status = statuses.get(i.getStatusId());
                    return new MyWorkItemResponse(i.getId(), i.getCode(), i.getSummary(), i.getProjectId(),
                            projects.get(i.getProjectId()).getName(),
                            status != null ? status.getName() : null,
                            status != null ? status.getCategory() : null,
                            i.getPriority(), i.getDueDate(), i.getUpdatedAt());
                })
                .toList();
    }
}
