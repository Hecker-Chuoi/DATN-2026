package com.datn.workservice.service;

import com.datn.workservice.dto.response.InvitationResponse;
import com.datn.workservice.enums.InvitationType;

import java.util.List;
import java.util.UUID;

public interface InvitationService {
    /** inviteeUserId có thể là id identity hoặc Keycloak sub, service tự quy đổi về Keycloak sub */
    InvitationResponse inviteToProject(UUID projectId, UUID inviteeUserId, UUID roleId, UUID invitedBy);
    /**
     * Mời theo email. Email đã có tài khoản thì như {@link #inviteToProject}; chưa có thì tạo lời mời chờ đăng ký
     * (hạn 7 ngày) và gửi mail mời đăng ký. Người đó đăng ký bằng đúng email rồi chấp nhận thì lời mời gắn vào tài khoản mới.
     */
    InvitationResponse inviteToProjectByEmail(UUID projectId, String email, UUID roleId, UUID invitedBy);
    /**
     * Lời mời đang chờ gửi tới người dùng hiện tại: theo user id, cộng lời mời theo email chưa gắn tài khoản
     * ({@code email} là email trong JWT, có thể null).
     */
    List<InvitationResponse> listMine(UUID userId, String email);
    /** Lời mời đang chờ của một dự án (cho quản trị dự án) */
    List<InvitationResponse> listForTarget(InvitationType type, UUID targetId);
    /** {@code email}: email trong JWT, dùng để nhận lời mời theo email (có thể null). */
    InvitationResponse accept(UUID invitationId, UUID userId, String email);
    InvitationResponse decline(UUID invitationId, UUID userId, String email);
    /** Người gửi, Global ADMIN hoặc quản trị dự án được hủy lời mời đang chờ */
    InvitationResponse cancel(UUID invitationId, UUID userId, boolean globalAdmin);
}
