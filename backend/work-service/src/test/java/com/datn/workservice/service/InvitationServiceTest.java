package com.datn.workservice.service;

import com.datn.common.dto.ApiResponse;
import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.client.IdentityClient;
import com.datn.workservice.client.WorkspaceClient;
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
import com.datn.workservice.service.impl.InvitationServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InvitationServiceTest {

    @Mock
    private InvitationRepository invitationRepository;
    @Mock
    private ProjectRepository projectRepository;
    @Mock
    private ProjectRoleRepository projectRoleRepository;
    @Mock
    private RoleAssignmentRepository roleAssignmentRepository;
    @Mock
    private ProjectMemberService projectMemberService;
    @Mock
    private IdentityClient identityClient;
    @Mock
    private com.datn.workservice.notification.ProjectNotifier projectNotifier;
    @Mock
    private WorkspaceClient workspaceClient;
    @Mock
    private InvitationEmailSender invitationEmailSender;

    @InjectMocks
    private InvitationServiceImpl invitationService;

    private UUID projectId;
    private UUID workspaceId;
    private UUID roleId;
    private UUID inviteeUserId;
    private UUID inviterUserId;
    private Project project;
    private ProjectRole projectRole;

    @BeforeEach
    void setUp() {
        projectId = UUID.randomUUID();
        workspaceId = UUID.randomUUID();
        roleId = UUID.randomUUID();
        inviteeUserId = UUID.randomUUID();
        inviterUserId = UUID.randomUUID();

        project = Project.builder()
                .id(projectId)
                .workspaceId(workspaceId)
                .name("Alpha Project")
                .key("ALPHA")
                .build();

        projectRole = ProjectRole.builder()
                .id(roleId)
                .projectId(projectId)
                .name("Developer")
                .build();
    }

    @Test
    @DisplayName("Ném ResourceNotFoundException khi không tìm thấy dự án")
    void inviteToProject_ThrowsNotFound_WhenProjectNotFound() {
        when(projectRepository.findById(projectId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> invitationService.inviteToProject(projectId, inviteeUserId, roleId, inviterUserId))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Không tìm thấy dự án");

        verify(invitationRepository, never()).save(any());
    }

    @Test
    @DisplayName("Ném BadRequestException khi vai trò không thuộc về dự án")
    void inviteToProject_ThrowsBadRequest_WhenRoleNotBelongsToProject() {
        ProjectRole foreignRole = ProjectRole.builder()
                .id(roleId)
                .projectId(UUID.randomUUID()) // khác projectId
                .name("Developer")
                .build();

        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(projectRoleRepository.findById(roleId)).thenReturn(Optional.of(foreignRole));

        assertThatThrownBy(() -> invitationService.inviteToProject(projectId, inviteeUserId, roleId, inviterUserId))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Vai trò không thuộc dự án này");

        verify(invitationRepository, never()).save(any());
    }

    @Test
    @DisplayName("Ném BadRequestException khi user đã là thành viên của dự án")
    void inviteToProject_ThrowsBadRequest_WhenUserAlreadyMember() {
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(projectRoleRepository.findById(roleId)).thenReturn(Optional.of(projectRole));
        when(projectMemberService.canonicalUserId(inviteeUserId)).thenReturn(inviteeUserId);
        when(roleAssignmentRepository.findByProjectIdAndUserId(projectId, inviteeUserId))
                .thenReturn(List.of(RoleAssignment.builder().id(UUID.randomUUID()).build()));

        assertThatThrownBy(() -> invitationService.inviteToProject(projectId, inviteeUserId, roleId, inviterUserId))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Người dùng đã là thành viên của dự án");

        verify(invitationRepository, never()).save(any());
    }

    @Test
    @DisplayName("Mời vào dự án thành công và gửi mail thông báo")
    void inviteToProject_Succeeds() {
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(projectRoleRepository.findById(roleId)).thenReturn(Optional.of(projectRole));
        when(projectMemberService.canonicalUserId(inviteeUserId)).thenReturn(inviteeUserId);
        when(roleAssignmentRepository.findByProjectIdAndUserId(projectId, inviteeUserId))
                .thenReturn(Collections.emptyList());
        when(invitationRepository.existsByTypeAndTargetIdAndInviteeUserIdAndStatus(
                eq(InvitationType.PROJECT), eq(projectId), eq(inviteeUserId), eq(InvitationStatus.PENDING)))
                .thenReturn(false);

        UUID invitationId = UUID.randomUUID();
        when(invitationRepository.save(any(Invitation.class))).thenAnswer(invocation -> {
            Invitation inv = invocation.getArgument(0);
            inv.setId(invitationId);
            return inv;
        });

        InvitationResponse response = invitationService.inviteToProject(projectId, inviteeUserId, roleId, inviterUserId);

        assertThat(response).isNotNull();
        assertThat(response.getId()).isEqualTo(invitationId);
        assertThat(response.getInviteeUserId()).isEqualTo(inviteeUserId);
        assertThat(response.getType()).isEqualTo(InvitationType.PROJECT);
        // G1: thông báo + email lời mời đi qua notification-service (outbox), không gửi mail trực tiếp nữa
        verify(projectNotifier, times(1)).invitationCreated(eq(project), any(Invitation.class), eq(projectRole.getName()), eq(inviterUserId));
    }

    @Test
    @DisplayName("Hủy lời mời: Thành công khi người gọi có quyền PROJECT_ADMIN")
    void cancel_SucceedsForProjectAdmin() {
        UUID invitationId = UUID.randomUUID();
        UUID managerUserId = UUID.randomUUID();

        Invitation inv = Invitation.builder()
                .id(invitationId)
                .type(InvitationType.PROJECT)
                .targetId(projectId)
                .inviteeUserId(inviteeUserId)
                .invitedBy(inviterUserId)
                .status(InvitationStatus.PENDING)
                .build();

        when(invitationRepository.findById(invitationId)).thenReturn(Optional.of(inv));
        when(projectMemberService.hasPermission(projectId, managerUserId, PermissionKey.PROJECT_ADMIN)).thenReturn(true);
        when(invitationRepository.save(any(Invitation.class))).thenAnswer(invocation -> invocation.getArgument(0));

        InvitationResponse res = invitationService.cancel(invitationId, managerUserId, false);

        assertThat(res.getStatus()).isEqualTo(InvitationStatus.CANCELLED);
        verify(invitationRepository).save(inv);
    }

    // ─── Mời theo email người chưa có tài khoản ──────────────────────────────

    /** identity-service trả 404 thật (Feign), như khi email chưa được đăng ký. */
    private static feign.FeignException.NotFound identityNotFound() {
        feign.Request request = feign.Request.create(feign.Request.HttpMethod.GET, "/internal/users/by-email",
                java.util.Map.of(), null, StandardCharsets.UTF_8, null);
        return new feign.FeignException.NotFound("not found", request, null, java.util.Map.of());
    }

    private void givenProjectAndRole() {
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(projectRoleRepository.findById(roleId)).thenReturn(Optional.of(projectRole));
    }

    private Invitation emailInvitation(String email, LocalDateTime expiresAt) {
        return Invitation.builder()
                .id(UUID.randomUUID()).type(InvitationType.PROJECT).targetId(projectId)
                .inviteeEmail(email).invitedBy(inviterUserId).projectRoleId(roleId)
                .status(InvitationStatus.PENDING).expiresAt(expiresAt).build();
    }

    @Test
    @DisplayName("Mời email chưa có tài khoản -> lời mời theo email (chưa có user id), hạn 7 ngày, gửi mail đăng ký")
    void inviteByEmail_unregistered_createsEmailInvitationAndSendsMail() {
        givenProjectAndRole();
        when(identityClient.getUserByEmail("newbie@example.com")).thenThrow(identityNotFound());
        when(invitationRepository.save(any(Invitation.class))).thenAnswer(i -> {
            Invitation inv = i.getArgument(0);
            inv.setId(UUID.randomUUID());
            return inv;
        });

        InvitationResponse res = invitationService
                .inviteToProjectByEmail(projectId, "  Newbie@Example.COM ", roleId, inviterUserId);

        assertThat(res.isPendingSignup()).isTrue();
        assertThat(res.getInviteeUserId()).isNull();
        assertThat(res.getInviteeEmail()).isEqualTo("newbie@example.com");
        assertThat(res.getExpiresAt()).isAfter(LocalDateTime.now().plusDays(6));
        verify(invitationEmailSender).sendProjectSignupInvite(eq("newbie@example.com"), anyString(),
                eq("Alpha Project"), eq("Developer"), eq(7));
        // Chưa có Keycloak sub nên không phát thông báo trong ứng dụng
        verify(projectNotifier, never()).invitationCreated(any(), any(), any(), any());
    }

    @Test
    @DisplayName("Email không hợp lệ -> 400, không tra identity, không gửi mail")
    void inviteByEmail_invalidEmail_isRejected() {
        assertThatThrownBy(() -> invitationService.inviteToProjectByEmail(projectId, "khong-phai-email", roleId, inviterUserId))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Email");
        verifyNoInteractions(identityClient, invitationEmailSender);
    }

    @Test
    @DisplayName("identity-service lỗi -> KHÔNG mời theo email (chưa biết người này có tài khoản hay chưa)")
    void inviteByEmail_identityDown_doesNotEmail() {
        givenProjectAndRole();
        when(identityClient.getUserByEmail(anyString())).thenThrow(new RuntimeException("connection refused"));

        assertThatThrownBy(() -> invitationService.inviteToProjectByEmail(projectId, "a@b.co", roleId, inviterUserId))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("thử lại");
        verify(invitationRepository, never()).save(any());
        verifyNoInteractions(invitationEmailSender);
    }

    @Test
    @DisplayName("Email đã có tài khoản -> mời như thường theo Keycloak sub (thông báo qua notification-service), không gửi mail đăng ký")
    void inviteByEmail_registeredUser_usesNormalInvitationFlow() {
        UUID sub = UUID.randomUUID();
        givenProjectAndRole();
        when(identityClient.getUserByEmail("jane@example.com")).thenReturn(ApiResponse.success(UserResponse.builder()
                .id(UUID.randomUUID()).keycloakId(sub.toString()).username("jane").email("jane@example.com").build()));
        when(invitationRepository.findByTargetAndEmail(InvitationType.PROJECT, projectId, "jane@example.com",
                InvitationStatus.PENDING)).thenReturn(Optional.empty());
        when(projectMemberService.canonicalUserId(sub)).thenReturn(sub);
        when(roleAssignmentRepository.findByProjectIdAndUserId(projectId, sub)).thenReturn(Collections.emptyList());
        when(invitationRepository.save(any(Invitation.class))).thenAnswer(i -> {
            Invitation inv = i.getArgument(0);
            inv.setId(UUID.randomUUID());
            return inv;
        });

        InvitationResponse res = invitationService
                .inviteToProjectByEmail(projectId, "Jane@Example.com", roleId, inviterUserId);

        assertThat(res.getInviteeUserId()).isEqualTo(sub);
        assertThat(res.isPendingSignup()).isFalse();
        verify(projectNotifier).invitationCreated(eq(project), any(Invitation.class), eq("Developer"), eq(inviterUserId));
        verifyNoInteractions(invitationEmailSender);
    }

    @Test
    @DisplayName("Đã có lời mời theo email còn hạn cho email này -> 400, không gửi mail lần nữa")
    void inviteByEmail_alreadyPending_isRejected() {
        givenProjectAndRole();
        when(identityClient.getUserByEmail("a@b.co")).thenThrow(identityNotFound());
        when(invitationRepository.findByTargetAndEmail(InvitationType.PROJECT, projectId, "a@b.co", InvitationStatus.PENDING))
                .thenReturn(Optional.of(emailInvitation("a@b.co", LocalDateTime.now().plusDays(3))));

        assertThatThrownBy(() -> invitationService.inviteToProjectByEmail(projectId, "a@b.co", roleId, inviterUserId))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("đang chờ");
        verify(invitationRepository, never()).save(any());
        verifyNoInteractions(invitationEmailSender);
    }

    @Test
    @DisplayName("Lời mời theo email cũ đã quá hạn -> đóng lại rồi mời lại được")
    void inviteByEmail_expiredPending_isCancelledAndReissued() {
        givenProjectAndRole();
        when(identityClient.getUserByEmail("a@b.co")).thenThrow(identityNotFound());
        Invitation expired = emailInvitation("a@b.co", LocalDateTime.now().minusDays(1));
        when(invitationRepository.findByTargetAndEmail(InvitationType.PROJECT, projectId, "a@b.co", InvitationStatus.PENDING))
                .thenReturn(Optional.of(expired));
        when(invitationRepository.save(any(Invitation.class))).thenAnswer(i -> {
            Invitation inv = i.getArgument(0);
            inv.setId(UUID.randomUUID());
            return inv;
        });

        invitationService.inviteToProjectByEmail(projectId, "a@b.co", roleId, inviterUserId);

        assertThat(expired.getStatus()).isEqualTo(InvitationStatus.CANCELLED);
        verify(invitationRepository).saveAndFlush(expired);
        verify(invitationEmailSender).sendProjectSignupInvite(eq("a@b.co"), anyString(), anyString(), anyString(), eq(7));
    }

    @Test
    @DisplayName("Quá 50 lời mời theo email còn hiệu lực -> 400 (chặn gửi mail hàng loạt)")
    void inviteByEmail_tooManyPending_isRejected() {
        givenProjectAndRole();
        when(identityClient.getUserByEmail("a@b.co")).thenThrow(identityNotFound());
        when(invitationRepository.countActiveUnclaimed(eq(InvitationType.PROJECT), eq(projectId),
                eq(InvitationStatus.PENDING), any())).thenReturn(50L);

        assertThatThrownBy(() -> invitationService.inviteToProjectByEmail(projectId, "a@b.co", roleId, inviterUserId))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("tối đa 50");
        verifyNoInteractions(invitationEmailSender);
    }

    @Test
    @DisplayName("Danh sách lời mời của tôi gồm cả lời mời theo email còn hạn, bỏ lời mời quá hạn")
    void listMine_includesUnclaimedEmailInvitesButNotExpired() {
        Invitation valid = emailInvitation("me@x.io", LocalDateTime.now().plusDays(2));
        Invitation expired = emailInvitation("me@x.io", LocalDateTime.now().minusMinutes(1));
        when(invitationRepository.findByInviteeUserIdAndStatusOrderByCreatedAtDesc(inviteeUserId, InvitationStatus.PENDING))
                .thenReturn(List.of());
        when(invitationRepository.findUnclaimedByEmail("me@x.io", InvitationStatus.PENDING))
                .thenReturn(List.of(valid, expired));
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));

        List<InvitationResponse> mine = invitationService.listMine(inviteeUserId, "Me@X.io");

        assertThat(mine).extracting(InvitationResponse::getId).containsExactly(valid.getId());
        assertThat(mine.get(0).isPendingSignup()).isTrue();
    }

    @Test
    @DisplayName("Không có email trong token -> không tra lời mời theo email")
    void listMine_withoutEmail_skipsEmailLookup() {
        when(invitationRepository.findByInviteeUserIdAndStatusOrderByCreatedAtDesc(inviteeUserId, InvitationStatus.PENDING))
                .thenReturn(List.of());

        assertThat(invitationService.listMine(inviteeUserId, null)).isEmpty();
        verify(invitationRepository, never()).findUnclaimedByEmail(anyString(), any());
    }

    @Test
    @DisplayName("Chủ email chấp nhận lời mời theo email -> gắn vào sub của họ và tạo role_assignment")
    void accept_emailInvitation_bindsToAccountAndAssignsRole() {
        Invitation inv = emailInvitation("me@x.io", LocalDateTime.now().plusDays(2));
        when(invitationRepository.findById(inv.getId())).thenReturn(Optional.of(inv));
        when(projectRoleRepository.findById(roleId)).thenReturn(Optional.of(projectRole));
        when(roleAssignmentRepository.findByProjectIdAndUserId(projectId, inviteeUserId)).thenReturn(Collections.emptyList());
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(invitationRepository.save(any(Invitation.class))).thenAnswer(i -> i.getArgument(0));

        InvitationResponse res = invitationService.accept(inv.getId(), inviteeUserId, "me@x.io");

        assertThat(inv.getInviteeUserId()).isEqualTo(inviteeUserId);
        assertThat(inv.getStatus()).isEqualTo(InvitationStatus.ACCEPTED);
        assertThat(res.getInviteeUserId()).isEqualTo(inviteeUserId);
        verify(roleAssignmentRepository).save(any(RoleAssignment.class));
    }

    @Test
    @DisplayName("Người khác (email khác / không có email) chấp nhận lời mời theo email -> bị từ chối, không gắn tài khoản")
    void accept_emailInvitation_byDifferentEmail_isDenied() {
        Invitation inv = emailInvitation("me@x.io", LocalDateTime.now().plusDays(2));
        when(invitationRepository.findById(inv.getId())).thenReturn(Optional.of(inv));

        assertThatThrownBy(() -> invitationService.accept(inv.getId(), UUID.randomUUID(), "other@x.io"))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> invitationService.accept(inv.getId(), UUID.randomUUID(), null))
                .isInstanceOf(AccessDeniedException.class);
        assertThat(inv.getInviteeUserId()).isNull();
        verify(roleAssignmentRepository, never()).save(any());
    }

    @Test
    @DisplayName("Chấp nhận lời mời theo email đã quá hạn -> 400, không tạo role_assignment")
    void accept_expiredEmailInvitation_isRejected() {
        Invitation inv = emailInvitation("me@x.io", LocalDateTime.now().minusMinutes(1));
        when(invitationRepository.findById(inv.getId())).thenReturn(Optional.of(inv));

        assertThatThrownBy(() -> invitationService.accept(inv.getId(), inviteeUserId, "me@x.io"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("hết hạn");
        verify(roleAssignmentRepository, never()).save(any());
    }

    @Test
    @DisplayName("Lời mời theo user id vẫn chỉ đúng người đó nhận, dù email trong token là gì")
    void accept_userIdInvitation_byAnotherUser_isDenied() {
        Invitation inv = Invitation.builder()
                .id(UUID.randomUUID()).type(InvitationType.PROJECT).targetId(projectId)
                .inviteeUserId(inviteeUserId).invitedBy(inviterUserId).projectRoleId(roleId)
                .status(InvitationStatus.PENDING).build();
        when(invitationRepository.findById(inv.getId())).thenReturn(Optional.of(inv));

        assertThatThrownBy(() -> invitationService.accept(inv.getId(), UUID.randomUUID(), "any@x.io"))
                .isInstanceOf(AccessDeniedException.class);
        verify(roleAssignmentRepository, never()).save(any());
    }
}
