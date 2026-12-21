package com.datn.workservice.service.impl;

import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.client.IdentityClient;
import com.datn.workservice.client.WorkspaceClient;
import com.datn.workservice.client.dto.EnsureWorkspaceMemberRequest;
import com.datn.workservice.client.dto.UserResponse;
import com.datn.workservice.dto.response.InvitationResponse;
import com.datn.workservice.entity.Invitation;
import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.ProjectRole;
import com.datn.workservice.entity.RoleAssignment;
import com.datn.workservice.enums.InvitationStatus;
import com.datn.workservice.enums.InvitationType;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.notification.InvitationEmailSender;
import com.datn.workservice.repository.InvitationRepository;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.ProjectRoleRepository;
import com.datn.workservice.repository.RoleAssignmentRepository;
import com.datn.workservice.service.InvitationService;
import com.datn.workservice.service.ProjectMemberService;
import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class InvitationServiceImpl implements InvitationService {

    private final InvitationRepository invitationRepository;
    private final ProjectRepository projectRepository;
    private final ProjectRoleRepository projectRoleRepository;
    private final RoleAssignmentRepository roleAssignmentRepository;
    private final ProjectMemberService projectMemberService;
    private final IdentityClient identityClient;
    private final com.datn.workservice.notification.ProjectNotifier projectNotifier;
    private final WorkspaceClient workspaceClient;
    private final InvitationEmailSender invitationEmailSender;

    /** Hạn của lời mời theo email (người nhận cần thời gian đăng ký và xác thực email). */
    static final int EMAIL_INVITE_TTL_DAYS = 7;
    /** Tối đa lời mời theo email còn hiệu lực mỗi dự án: tránh dùng hệ thống để gửi mail hàng loạt. */
    static final int MAX_PENDING_EMAIL_INVITES = 50;
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    @Override
    @Transactional
    public InvitationResponse inviteToProject(UUID projectId, UUID inviteeUserId, UUID roleId, UUID invitedBy) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án: " + projectId));
        ProjectRole role = projectRoleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy vai trò: " + roleId));
        if (!projectId.equals(role.getProjectId())) {
            throw new BadRequestException("Vai trò không thuộc dự án này");
        }
        UUID invitee = projectMemberService.canonicalUserId(inviteeUserId);
        if (!roleAssignmentRepository.findByProjectIdAndUserId(projectId, invitee).isEmpty()) {
            throw new BadRequestException("Người dùng đã là thành viên của dự án");
        }
        assertNoPending(InvitationType.PROJECT, projectId, invitee);
        Invitation saved = invitationRepository.save(Invitation.builder()
                .type(InvitationType.PROJECT)
                .targetId(projectId)
                .inviteeUserId(invitee)
                .invitedBy(invitedBy)
                .projectRoleId(roleId)
                .build());
        log.info("Project invitation created: project={}, invitee={}, by={}", projectId, invitee, invitedBy);
        InvitationResponse res = toResponse(saved);
        // G1: thông báo trong ứng dụng + email lời mời (notification-service gửi, template invite-member)
        projectNotifier.invitationCreated(project, saved, role.getName(), invitedBy);
        return res;
    }

    @Override
    @Transactional
    public InvitationResponse inviteToProjectByEmail(UUID projectId, String rawEmail, UUID roleId, UUID invitedBy) {
        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw new BadRequestException("Email chưa đúng định dạng, ví dụ: user@example.com");
        }
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy dự án: " + projectId));
        ProjectRole role = projectRoleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy vai trò: " + roleId));
        if (!projectId.equals(role.getProjectId())) {
            throw new BadRequestException("Vai trò không thuộc dự án này");
        }

        UserResponse existing = lookupUserByEmail(email);
        if (existing != null) {
            // Email đã có tài khoản: mời như thường (thông báo + mail đi qua notification-service)
            UUID inviteeId = parseUuid(existing.getKeycloakId());
            if (inviteeId == null) inviteeId = existing.getId();
            if (inviteeId == null) {
                throw new ResourceNotFoundException("Không tìm thấy người dùng: " + email);
            }
            assertNoEmailInvitePending(projectId, email);
            return inviteToProject(projectId, inviteeId, roleId, invitedBy);
        }

        // Chưa có tài khoản: lời mời chờ đăng ký, không có user id nên không phát thông báo trong ứng dụng.
        LocalDateTime now = LocalDateTime.now();
        Optional<Invitation> pending = invitationRepository
                .findByTargetAndEmail(InvitationType.PROJECT, projectId, email, InvitationStatus.PENDING);
        if (pending.isPresent()) {
            Invitation old = pending.get();
            if (!isExpired(old, now)) {
                throw new BadRequestException("Đã có lời mời đang chờ gửi tới email này");
            }
            // Lời mời cũ quá hạn: đóng lại để giải phóng ràng buộc "một lời mời chờ mỗi email" rồi mời lại.
            old.setStatus(InvitationStatus.CANCELLED);
            old.setRespondedAt(now);
            invitationRepository.saveAndFlush(old);
        }
        if (invitationRepository.countActiveUnclaimed(InvitationType.PROJECT, projectId, InvitationStatus.PENDING, now)
                >= MAX_PENDING_EMAIL_INVITES) {
            throw new BadRequestException("Dự án đang có quá nhiều lời mời chờ người chưa đăng ký (tối đa "
                    + MAX_PENDING_EMAIL_INVITES + "). Hãy huỷ bớt hoặc đợi họ phản hồi.");
        }

        Invitation saved = invitationRepository.save(Invitation.builder()
                .type(InvitationType.PROJECT)
                .targetId(projectId)
                .inviteeEmail(email)
                .invitedBy(invitedBy)
                .projectRoleId(roleId)
                .expiresAt(now.plusDays(EMAIL_INVITE_TTL_DAYS))
                .build());
        log.info("Project email invitation created: project={}, by={}", projectId, invitedBy);

        String inviterName = Optional.ofNullable(fetchUser(invitedBy)).map(InvitationServiceImpl::displayName)
                .orElse("Một thành viên");
        invitationEmailSender.sendProjectSignupInvite(email, inviterName, project.getName(), role.getName(),
                EMAIL_INVITE_TTL_DAYS);
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvitationResponse> listMine(UUID userId, String email) {
        List<Invitation> mine = new ArrayList<>(invitationRepository
                .findByInviteeUserIdAndStatusOrderByCreatedAtDesc(userId, InvitationStatus.PENDING));
        if (email != null && !email.isBlank()) {
            LocalDateTime now = LocalDateTime.now();
            invitationRepository.findUnclaimedByEmail(email.trim().toLowerCase(Locale.ROOT), InvitationStatus.PENDING)
                    .stream().filter(i -> !isExpired(i, now)).forEach(mine::add);
        }
        return mine.stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<InvitationResponse> listForTarget(InvitationType type, UUID targetId) {
        return invitationRepository.findByTypeAndTargetIdAndStatusOrderByCreatedAtDesc(type, targetId, InvitationStatus.PENDING)
                .stream().map(this::toResponse).toList();
    }

    @Override
    @Transactional
    public InvitationResponse accept(UUID invitationId, UUID userId, String email) {
        Invitation inv = requirePendingForInvitee(invitationId, userId, email);
        ProjectRole role = projectRoleRepository.findById(inv.getProjectRoleId())
                .orElseThrow(() -> new BadRequestException("Vai trò trong lời mời không còn tồn tại"));
        if (roleAssignmentRepository.findByProjectIdAndUserId(inv.getTargetId(), userId).isEmpty()) {
            roleAssignmentRepository.save(RoleAssignment.builder()
                    .projectId(inv.getTargetId()).userId(userId).roleId(role.getId()).build());
        }

        // Tự động liên đới thành viên vào Không gian làm việc (Smart Auto-Cascade)
        try {
            projectRepository.findById(inv.getTargetId()).ifPresent(project -> {
                if (project.getWorkspaceId() != null) {
                    workspaceClient.ensureMember(
                            project.getWorkspaceId(),
                            EnsureWorkspaceMemberRequest.builder()
                                    .userId(userId)
                                    .role("MEMBER")
                                    .invitedBy(inv.getInvitedBy())
                                    .build()
                    );
                    log.info("Smart auto-cascade: Đã đảm bảo user {} là thành viên workspace {}", userId, project.getWorkspaceId());
                }
            });
        } catch (Exception e) {
            log.warn("Không thể auto-cascade user {} vào workspace cho project {}: {}", userId, inv.getTargetId(), e.getMessage());
        }

        inv.setStatus(InvitationStatus.ACCEPTED);
        inv.setRespondedAt(LocalDateTime.now());
        log.info("Invitation {} accepted by {}", invitationId, userId);
        Invitation saved = invitationRepository.save(inv);
        // G4 (+ đóng G1 của người được mời)
        projectRepository.findById(inv.getTargetId())
                .ifPresent(p -> projectNotifier.invitationAnswered(p, saved, true, role.getName(), userId));
        return toResponse(saved);
    }

    @Override
    @Transactional
    public InvitationResponse decline(UUID invitationId, UUID userId, String email) {
        Invitation inv = requirePendingForInvitee(invitationId, userId, email);
        inv.setStatus(InvitationStatus.DECLINED);
        inv.setRespondedAt(LocalDateTime.now());
        Invitation saved = invitationRepository.save(inv);
        String roleName = inv.getProjectRoleId() == null ? null
                : projectRoleRepository.findById(inv.getProjectRoleId()).map(ProjectRole::getName).orElse(null);
        projectRepository.findById(inv.getTargetId())
                .ifPresent(p -> projectNotifier.invitationAnswered(p, saved, false, roleName, userId));
        return toResponse(saved);
    }

    @Override
    @Transactional
    public InvitationResponse cancel(UUID invitationId, UUID userId, boolean globalAdmin) {
        Invitation inv = requirePending(invitationId);
        boolean allowed = globalAdmin
                || userId.equals(inv.getInvitedBy())
                || (inv.getType() == InvitationType.PROJECT
                    && projectMemberService.hasPermission(inv.getTargetId(), userId, PermissionKey.PROJECT_ADMIN));
        if (!allowed) {
            throw new AccessDeniedException("Bạn không có quyền hủy lời mời này");
        }
        inv.setStatus(InvitationStatus.CANCELLED);
        inv.setRespondedAt(LocalDateTime.now());
        Invitation saved = invitationRepository.save(inv);
        // Đóng G1 của người được mời (sự kiện nội bộ, không tạo thông báo mới)
        projectRepository.findById(inv.getTargetId())
                .ifPresent(p -> projectNotifier.invitationCancelled(p, saved, userId));
        return toResponse(saved);
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    private void assertNoPending(InvitationType type, UUID targetId, UUID inviteeUserId) {
        if (invitationRepository.existsByTypeAndTargetIdAndInviteeUserIdAndStatus(type, targetId, inviteeUserId, InvitationStatus.PENDING)) {
            throw new BadRequestException("Đã có lời mời đang chờ người dùng này trả lời");
        }
    }

    private Invitation requirePending(UUID invitationId) {
        Invitation inv = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lời mời: " + invitationId));
        if (inv.getStatus() != InvitationStatus.PENDING) {
            throw new BadRequestException("Lời mời đã được xử lý trước đó");
        }
        return inv;
    }

    /**
     * Lời mời theo email (chưa có user id): chỉ chủ email đó nhận được, và phải còn hạn. Khớp thì gắn lời mời
     * vào tài khoản người gọi; thay đổi này được lưu cùng lúc accept / decline lưu trạng thái.
     */
    private Invitation requirePendingForInvitee(UUID invitationId, UUID userId, String email) {
        Invitation inv = requirePending(invitationId);
        if (inv.getInviteeUserId() == null) {
            if (email == null || !email.equalsIgnoreCase(inv.getInviteeEmail())) {
                throw new AccessDeniedException("Lời mời này không dành cho bạn");
            }
            if (isExpired(inv, LocalDateTime.now())) {
                throw new BadRequestException("Lời mời đã hết hạn, hãy nhờ người mời gửi lại");
            }
            inv.setInviteeUserId(userId);
            return inv;
        }
        if (!userId.equals(inv.getInviteeUserId())) {
            throw new AccessDeniedException("Lời mời này không dành cho bạn");
        }
        return inv;
    }

    private static boolean isExpired(Invitation inv, LocalDateTime now) {
        return inv.getExpiresAt() != null && !inv.getExpiresAt().isAfter(now);
    }

    /** Đã mời theo email từ lúc người này chưa đăng ký thì không tạo thêm bản thứ hai. */
    private void assertNoEmailInvitePending(UUID projectId, String email) {
        boolean pending = invitationRepository
                .findByTargetAndEmail(InvitationType.PROJECT, projectId, email, InvitationStatus.PENDING)
                .filter(i -> !isExpired(i, LocalDateTime.now())).isPresent();
        if (pending) {
            throw new BadRequestException("Đã có lời mời đang chờ gửi tới email này");
        }
    }

    /**
     * @return null khi identity-service xác nhận KHÔNG có tài khoản với email này (404).
     * @throws BadRequestException khi identity-service lỗi: chưa biết người này có tài khoản hay không thì
     *                             không được mời theo email, kẻo gửi mail "hãy đăng ký" cho người đã có tài khoản.
     */
    private UserResponse lookupUserByEmail(String email) {
        try {
            var res = identityClient.getUserByEmail(email);
            return res == null ? null : res.getData();
        } catch (FeignException.NotFound e) {
            return null;
        } catch (Exception e) {
            log.warn("Không tra được user theo email [{}]: {}", email, e.getMessage());
            throw new BadRequestException("Chưa kiểm tra được tài khoản lúc này, vui lòng thử lại sau ít phút");
        }
    }

    private static UUID parseUuid(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return UUID.fromString(s.trim());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private InvitationResponse toResponse(Invitation inv) {
        Project target = projectRepository.findById(inv.getTargetId()).orElse(null);
        String targetName = target != null ? target.getName() : null;
        String roleName = inv.getProjectRoleId() == null ? null
                : projectRoleRepository.findById(inv.getProjectRoleId()).map(ProjectRole::getName).orElse(null);

        UserResponse inviter = fetchUser(inv.getInvitedBy());
        UserResponse invitee = fetchUser(inv.getInviteeUserId());
        return InvitationResponse.builder()
                .id(inv.getId())
                .type(inv.getType())
                .targetId(inv.getTargetId())
                .targetName(targetName)
                .workspaceId(target != null ? target.getWorkspaceId() : null)
                .roleName(roleName)
                .status(inv.getStatus())
                .invitedBy(inv.getInvitedBy())
                .inviterName(displayName(inviter))
                .inviteeUserId(inv.getInviteeUserId())
                .inviteeName(displayName(invitee))
                .inviteeEmail(invitee != null && invitee.getEmail() != null ? invitee.getEmail() : inv.getInviteeEmail())
                .pendingSignup(inv.getInviteeUserId() == null)
                .expiresAt(inv.getExpiresAt())
                .createdAt(inv.getCreatedAt())
                .respondedAt(inv.getRespondedAt())
                .build();
    }

    private UserResponse fetchUser(UUID userId) {
        if (userId == null) return null;
        try {
            var res = identityClient.getUserById(userId);
            return res != null ? res.getData() : null;
        } catch (Exception e) {
            log.debug("Could not fetch user {}: {}", userId, e.getMessage());
            return null;
        }
    }

    private static String displayName(UserResponse u) {
        if (u == null) return null;
        String first = u.getFirstName() == null ? "" : u.getFirstName();
        String last = u.getLastName() == null ? "" : u.getLastName();
        String full = (first + " " + last).trim();
        if (!full.isEmpty()) return full;
        return u.getUsername() != null ? u.getUsername() : u.getEmail();
    }
}
