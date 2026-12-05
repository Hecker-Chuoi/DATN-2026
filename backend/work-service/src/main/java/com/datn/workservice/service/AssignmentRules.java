package com.datn.workservice.service;

import com.datn.common.exception.BadRequestException;
import com.datn.workservice.enums.PermissionKey;

import java.util.UUID;

/** Ai được nhận việc: người làm được việc đó (Member, Admin dự án). Người xem (Viewer) thì không. */
public final class AssignmentRules {

    private AssignmentRules() {
    }

    public static boolean canBeAssigned(ProjectMemberService members, UUID projectId, UUID userId) {
        return members.hasPermission(projectId, userId, PermissionKey.ISSUE_TRANSITION);
    }

    public static void requireAssignable(ProjectMemberService members, UUID projectId, UUID userId) {
        if (!canBeAssigned(members, projectId, userId)) {
            throw new BadRequestException("Chỉ giao được việc cho thành viên hoặc quản trị dự án (không giao cho người xem)");
        }
    }
}
