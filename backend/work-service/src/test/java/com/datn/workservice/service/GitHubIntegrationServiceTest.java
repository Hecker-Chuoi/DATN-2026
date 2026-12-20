package com.datn.workservice.service;

import com.datn.common.exception.BadRequestException;
import com.datn.workservice.client.GitHubApiClient;
import com.datn.workservice.dto.github.ConnectRepoRequest;
import com.datn.workservice.dto.github.GitHubBranchDto;
import com.datn.workservice.dto.github.GitHubIssueDto;
import com.datn.workservice.dto.github.GitHubRepoDto;
import com.datn.workservice.dto.github.GitHubSyncResultResponse;
import com.datn.workservice.dto.github.GitHubUserResponse;
import com.datn.workservice.dto.request.ExecuteTransitionRequest;
import com.datn.workservice.dto.response.AvailableTransitionResponse;
import com.datn.workservice.entity.*;
import com.datn.workservice.enums.GitHubLinkType;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.repository.*;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.security.GitHubOAuthStateService;
import com.datn.workservice.security.GitHubWebhookSignatureValidator;
import com.datn.workservice.service.impl.GitHubIntegrationServiceImpl;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GitHubIntegrationServiceTest {

    @Mock
    private GitHubApiClient gitHubApiClient;
    @Mock
    private UserGitHubTokenRepository userGitHubTokenRepository;
    @Mock
    private ProjectGitHubRepoRepository projectGitHubRepoRepository;
    @Mock
    private ProjectRepository projectRepository;
    @Mock
    private WorkItemRepository workItemRepository;
    @Mock
    private WorkItemGitHubLinkRepository workItemGitHubLinkRepository;
    @Mock
    private WorkItemTypeRepository workItemTypeRepository;
    @Mock
    private StatusRepository statusRepository;
    @Mock
    private AtomicKeySequenceGenerator atomicKeySequenceGenerator;
    @Mock
    private LexoRankService lexoRankService;
    @Mock
    private GitHubWebhookSignatureValidator gitHubWebhookSignatureValidator;
    @Mock
    private GitHubOAuthStateService gitHubOAuthStateService;
    @Mock
    private ProjectMemberService projectMemberService;
    @Mock
    private WorkflowEngineService workflowEngineService;
    @Mock
    private TransactionTemplate transactionTemplate;
    @Mock
    private com.datn.workservice.client.IdentityClient identityClient;
    @Mock
    private com.datn.workservice.service.WorkItemAuditService workItemAuditService;
    @Mock
    private com.datn.workservice.notification.WorkItemNotifier workItemNotifier;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private GitHubIntegrationServiceImpl gitHubIntegrationService;

    private UUID projectId;
    private UUID currentUserId;
    private Project project;
    private ProjectGitHubRepo projectRepo;
    private UserGitHubToken userToken;
    private Status todoStatus;
    private Status doneStatus;
    private WorkItemType taskType;

    @BeforeEach
    void setUp() {
        lenient().when(transactionTemplate.execute(any())).thenAnswer(inv ->
                ((TransactionCallback<?>) inv.getArgument(0)).doInTransaction(null));

        projectId = UUID.randomUUID();
        currentUserId = UUID.randomUUID();
        // Token chỉ được dùng khi chủ token còn trong dự án
        lenient().when(projectMemberService.hasPermission(projectId, currentUserId, PermissionKey.PROJECT_VIEW)).thenReturn(true);

        project = Project.builder()
                .id(projectId)
                .name("DATN Core Platform")
                .key("DATN")
                .leadUserId(currentUserId)
                .build();

        projectRepo = ProjectGitHubRepo.builder()
                .id(UUID.randomUUID())
                .projectId(projectId)
                .repoOwner("datn-team")
                .repoName("work-service")
                .repoFullName("datn-team/work-service")
                .repoUrl("https://github.com/datn-team/work-service")
                .webhookSecret("secret-xyz")
                .syncIssuesEnabled(true)
                .autoCloseGithubIssueOnDone(true)
                .build();

        userToken = UserGitHubToken.builder()
                .userId(currentUserId)
                .githubUsername("dev-tester")
                .accessTokenEncrypted("gho_mockToken123")
                .build();

        todoStatus = Status.builder()
                .id(UUID.randomUUID())
                .projectId(projectId)
                .name("To Do")
                .category(StatusCategory.TODO)
                .build();

        doneStatus = Status.builder()
                .id(UUID.randomUUID())
                .projectId(projectId)
                .name("Done")
                .category(StatusCategory.DONE)
                .build();

        taskType = WorkItemType.builder()
                .id(UUID.randomUUID())
                .projectId(projectId)
                .name("Task")
                .code("TASK")
                .hierarchyLevel(0)
                .build();
    }

    @Test
    @DisplayName("syncIssues: Kéo Issues thành công và lưu WorkItems kèm liên kết GitHub")
    void testSyncIssues_Success() {
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.of(projectRepo));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));

        GitHubIssueDto issue1 = GitHubIssueDto.builder()
                .id(101L)
                .number(1)
                .title("Issue 1: Fix bug login")
                .body("Login returns 500")
                .state("open")
                .htmlUrl("https://github.com/datn-team/work-service/issues/1")
                .user(GitHubUserResponse.builder().login("octocat").build())
                .build();

        GitHubIssueDto issue2 = GitHubIssueDto.builder()
                .id(102L)
                .number(2)
                .title("Issue 2: Add avatar upload")
                .body("Upload avatar to S3")
                .state("closed")
                .htmlUrl("https://github.com/datn-team/work-service/issues/2")
                .user(GitHubUserResponse.builder().login("octocat").build())
                .build();

        when(gitHubApiClient.getRepositoryIssues(eq("gho_mockToken123"), eq("datn-team"), eq("work-service"), eq("all")))
                .thenReturn(List.of(issue1, issue2));

        when(workItemTypeRepository.findByProjectIdOrProjectIdIsNull(projectId)).thenReturn(List.of(taskType));
        when(statusRepository.findByProjectId(projectId)).thenReturn(List.of(todoStatus, doneStatus));
        when(atomicKeySequenceGenerator.generateNextCode("DATN")).thenReturn("DATN-1", "DATN-2");
        when(lexoRankService.calculateInitialRank()).thenReturn("0|i00000:");

        when(workItemRepository.save(any(WorkItem.class))).thenAnswer(invocation -> {
            WorkItem wi = invocation.getArgument(0);
            wi.setId(UUID.randomUUID());
            return wi;
        });

        GitHubSyncResultResponse result = gitHubIntegrationService.syncIssues(projectId, currentUserId);

        assertThat(result.getTotalFound()).isEqualTo(2);
        assertThat(result.getImportedCount()).isEqualTo(2);
        assertThat(result.getUpdatedCount()).isEqualTo(0);
        assertThat(result.getLastSyncedAt()).isNotNull();

        verify(workItemRepository, times(2)).save(any(WorkItem.class));
        verify(workItemGitHubLinkRepository, times(2)).save(any(WorkItemGitHubLink.class));
        verify(projectGitHubRepoRepository).save(projectRepo);
    }

    @Test
    @DisplayName("handleWebhook: Sự kiện ping trả về 200 mà không lỗi")
    void testHandleWebhook_Ping() {
        String payload = "{\"hook_id\":12345,\"zen\":\"Design for failure.\"}";
        gitHubIntegrationService.handleWebhook("ping", "any-sig", payload);
    }

    @Test
    @DisplayName("handleWebhook: Chữ ký không hợp lệ quăng BadRequestException")
    void testHandleWebhook_InvalidSignature() {
        String payload = "{\"repository\":{\"full_name\":\"datn-team/work-service\"}}";
        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service")).thenReturn(List.of(projectRepo));
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), anyString())).thenReturn(false);

        assertThatThrownBy(() -> gitHubIntegrationService.handleWebhook("issues", "invalid-sig", payload))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Chữ ký Webhook GitHub không hợp lệ");
    }

    @Test
    @DisplayName("handleWebhook: Sự kiện issues.opened tạo WorkItem và Link mới")
    void testHandleWebhook_IssuesOpened() {
        String payload = """
            {
                "action": "opened",
                "repository": { "full_name": "datn-team/work-service" },
                "issue": {
                    "id": 555,
                    "number": 15,
                    "title": "OAuth token expires too soon",
                    "body": "Token TTL should be 1 hour",
                    "state": "open",
                    "html_url": "https://github.com/datn-team/work-service/issues/15",
                    "user": { "login": "dev1", "avatar_url": "https://avatar.com/1" }
                }
            }
            """;

        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service")).thenReturn(List.of(projectRepo));
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), eq("secret-xyz"))).thenReturn(true);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(workItemGitHubLinkRepository.findByProjectIdAndLinkTypeAndGithubNumber(projectId, GitHubLinkType.ISSUE, 15))
                .thenReturn(Optional.empty());

        when(workItemTypeRepository.findByProjectIdOrProjectIdIsNull(projectId)).thenReturn(List.of(taskType));
        when(statusRepository.findByProjectId(projectId)).thenReturn(List.of(todoStatus));
        when(atomicKeySequenceGenerator.generateNextCode("DATN")).thenReturn("DATN-15");
        when(lexoRankService.calculateInitialRank()).thenReturn("0|i00000:");

        when(workItemRepository.save(any(WorkItem.class))).thenAnswer(inv -> {
            WorkItem wi = inv.getArgument(0);
            wi.setId(UUID.randomUUID());
            return wi;
        });

        gitHubIntegrationService.handleWebhook("issues", "valid-sig", payload);

        verify(workItemRepository).save(any(WorkItem.class));
        verify(workItemGitHubLinkRepository).saveAndFlush(argThat(link ->
                link.getGithubNumber() == 15 && "OPEN".equals(link.getStatus()) && projectId.equals(link.getProjectId())
        ));
    }

    private static final String CLOSED_PAYLOAD = """
            {
                "action": "closed",
                "repository": { "full_name": "datn-team/work-service" },
                "sender": { "id": 999, "login": "dev1" },
                "issue": {
                    "id": 555,
                    "number": 15,
                    "state": "closed"
                }
            }
            """;

    private WorkItemGitHubLink stubLinkedIssue15(UUID workItemId) {
        WorkItemGitHubLink existingLink = WorkItemGitHubLink.builder()
                .id(UUID.randomUUID())
                .workItemId(workItemId)
                .projectId(projectId)
                .linkType(GitHubLinkType.ISSUE)
                .githubNumber(15)
                .status("OPEN")
                .build();
        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service")).thenReturn(List.of(projectRepo));
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), eq("secret-xyz"))).thenReturn(true);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(workItemGitHubLinkRepository.findByProjectIdAndLinkTypeAndGithubNumber(projectId, GitHubLinkType.ISSUE, 15))
                .thenReturn(Optional.of(existingLink));
        return existingLink;
    }

    @Test
    @DisplayName("handleWebhook: issues.closed chuyển Task qua WorkflowEngine với tư cách người đóng Issue (qua cổng Tạm hoàn thành)")
    void testHandleWebhook_IssuesClosed_GoesThroughWorkflow() {
        UUID workItemId = UUID.randomUUID();
        WorkItem existingItem = WorkItem.builder()
                .id(workItemId)
                .projectId(projectId)
                .code("DATN-15")
                .statusId(todoStatus.getId())
                .build();
        WorkItemGitHubLink existingLink = stubLinkedIssue15(workItemId);

        UUID actorId = UUID.randomUUID();
        UUID doneTransitionId = UUID.randomUUID();
        when(userGitHubTokenRepository.findAllByGithubUserId(999L))
                .thenReturn(List.of(UserGitHubToken.builder().userId(actorId).accessTokenEncrypted("x").build()));
        when(projectMemberService.hasPermission(projectId, actorId, PermissionKey.ISSUE_TRANSITION)).thenReturn(true);
        when(workItemRepository.findById(workItemId)).thenReturn(Optional.of(existingItem));
        when(statusRepository.findById(todoStatus.getId())).thenReturn(Optional.of(todoStatus));
        when(workflowEngineService.getAvailableTransitions(workItemId, actorId)).thenReturn(List.of(
                AvailableTransitionResponse.builder().transitionId(UUID.randomUUID()).toStatusCategory(StatusCategory.IN_PROGRESS).build(),
                AvailableTransitionResponse.builder().transitionId(doneTransitionId).toStatusCategory(StatusCategory.DONE).build()
        ));
        when(workflowEngineService.executeTransition(eq(workItemId), eq(doneTransitionId), any(ExecuteTransitionRequest.class), eq(actorId)))
                .thenReturn(existingItem);

        gitHubIntegrationService.handleWebhook("issues", "valid-sig", CLOSED_PAYLOAD);

        assertThat(existingLink.getStatus()).isEqualTo("CLOSED");
        verify(workItemGitHubLinkRepository).save(existingLink);
        verify(workflowEngineService).executeTransition(eq(workItemId), eq(doneTransitionId),
                argThat(r -> "DONE".equals(r.getResolution())), eq(actorId));
        // Không gán thẳng statusId nữa
        verify(workItemRepository, never()).save(any(WorkItem.class));
    }

    @Test
    @DisplayName("handleWebhook: issues.closed khi quy trình không có bước Cần làm → Hoàn thành thì đi qua Đang làm rồi Hoàn thành")
    void testHandleWebhook_IssuesClosed_FromTodo_GoesThroughInProgress() {
        UUID workItemId = UUID.randomUUID();
        WorkItem existingItem = WorkItem.builder()
                .id(workItemId)
                .projectId(projectId)
                .code("DATN-15")
                .statusId(todoStatus.getId())
                .build();
        stubLinkedIssue15(workItemId);

        UUID actorId = UUID.randomUUID();
        UUID startTransitionId = UUID.randomUUID();
        UUID doneTransitionId = UUID.randomUUID();
        when(userGitHubTokenRepository.findAllByGithubUserId(999L))
                .thenReturn(List.of(UserGitHubToken.builder().userId(actorId).accessTokenEncrypted("x").build()));
        when(projectMemberService.hasPermission(projectId, actorId, PermissionKey.ISSUE_TRANSITION)).thenReturn(true);
        when(workItemRepository.findById(workItemId)).thenReturn(Optional.of(existingItem));
        when(statusRepository.findById(todoStatus.getId())).thenReturn(Optional.of(todoStatus));
        // Lần 1 (ở Cần làm): chỉ có bước sang Đang làm. Lần 2 (sau khi bắt đầu): có bước sang Hoàn thành.
        when(workflowEngineService.getAvailableTransitions(workItemId, actorId)).thenReturn(
                List.of(AvailableTransitionResponse.builder().transitionId(startTransitionId).toStatusCategory(StatusCategory.IN_PROGRESS).build()),
                List.of(AvailableTransitionResponse.builder().transitionId(doneTransitionId).toStatusCategory(StatusCategory.DONE).build()));
        when(workflowEngineService.executeTransition(eq(workItemId), any(UUID.class), any(ExecuteTransitionRequest.class), eq(actorId)))
                .thenReturn(existingItem);

        gitHubIntegrationService.handleWebhook("issues", "valid-sig", CLOSED_PAYLOAD);

        var order = inOrder(workflowEngineService);
        order.verify(workflowEngineService).executeTransition(eq(workItemId), eq(startTransitionId),
                argThat(r -> r.getResolution() == null), eq(actorId));
        order.verify(workflowEngineService).executeTransition(eq(workItemId), eq(doneTransitionId),
                argThat(r -> "DONE".equals(r.getResolution())), eq(actorId));
    }

    @Test
    @DisplayName("handleWebhook: issues.closed bởi người chưa liên kết DATN chỉ cập nhật liên kết, không đổi Task")
    void testHandleWebhook_IssuesClosed_UnknownSender() {
        WorkItemGitHubLink existingLink = stubLinkedIssue15(UUID.randomUUID());
        when(userGitHubTokenRepository.findAllByGithubUserId(999L)).thenReturn(List.of());

        gitHubIntegrationService.handleWebhook("issues", "valid-sig", CLOSED_PAYLOAD);

        assertThat(existingLink.getStatus()).isEqualTo("CLOSED");
        verifyNoInteractions(workflowEngineService);
    }

    @Test
    @DisplayName("handleWebhook: tắt cờ autoCloseTaskOnIssueClose thì không đổi Task")
    void testHandleWebhook_IssuesClosed_FlagDisabled() {
        projectRepo.setAutoCloseTaskOnIssueClose(false);
        WorkItemGitHubLink existingLink = stubLinkedIssue15(UUID.randomUUID());

        gitHubIntegrationService.handleWebhook("issues", "valid-sig", CLOSED_PAYLOAD);

        assertThat(existingLink.getStatus()).isEqualTo("CLOSED");
        verifyNoInteractions(workflowEngineService);
        verify(userGitHubTokenRepository, never()).findAllByGithubUserId(any());
    }

    @Test
    @DisplayName("handleWebhook: repo nối vào 2 dự án -> chỉ xử lý dự án có secret khớp chữ ký")
    void testHandleWebhook_MultipleProjects_OnlyVerifiedProcessed() {
        ProjectGitHubRepo otherRepo = ProjectGitHubRepo.builder()
                .projectId(UUID.randomUUID())
                .repoFullName("Datn-Team/Work-Service")
                .webhookSecret("other-secret")
                .syncIssuesEnabled(true)
                .build();
        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service"))
                .thenReturn(List.of(otherRepo, projectRepo));
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), eq("other-secret"))).thenReturn(false);
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), eq("secret-xyz"))).thenReturn(true);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(workItemGitHubLinkRepository.findByProjectIdAndLinkTypeAndGithubNumber(projectId, GitHubLinkType.ISSUE, 15))
                .thenReturn(Optional.empty());

        String payload = """
            { "action": "deleted", "repository": { "full_name": "datn-team/work-service" }, "issue": { "number": 15 } }
            """;
        gitHubIntegrationService.handleWebhook("issues", "sig", payload);

        verify(projectRepository).findById(projectId);
        verify(projectRepository, never()).findById(otherRepo.getProjectId());
    }

    @Test
    @DisplayName("handleWebhook: repo chưa có secret (kết nối trước V13) bị từ chối")
    void testHandleWebhook_NoSecret_Rejected() {
        projectRepo.setWebhookSecret(null);
        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service")).thenReturn(List.of(projectRepo));

        assertThatThrownBy(() -> gitHubIntegrationService.handleWebhook("issues", "sig", CLOSED_PAYLOAD))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(gitHubWebhookSignatureValidator);
    }

    @Test
    @DisplayName("syncIssues: không dùng token của người ngoài dự án khi người gọi/Lead chưa kết nối GitHub")
    void testSyncIssues_NoProjectToken_Throws() {
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.of(projectRepo));
        when(userGitHubTokenRepository.findByUserId(any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gitHubIntegrationService.syncIssues(projectId, UUID.randomUUID()))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(gitHubApiClient);
    }

    private WorkItem stubPrTask(String code, Status status) {
        WorkItem item = WorkItem.builder()
                .id(UUID.randomUUID())
                .projectId(projectId)
                .code(code)
                .statusId(status.getId())
                .build();
        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service")).thenReturn(List.of(projectRepo));
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), eq("secret-xyz"))).thenReturn(true);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        lenient().when(workItemRepository.findByProjectIdAndCode(projectId, code)).thenReturn(Optional.of(item));
        lenient().when(workItemGitHubLinkRepository.findByWorkItemIdAndLinkTypeAndGithubNumber(any(), eq(GitHubLinkType.PULL_REQUEST), anyInt()))
                .thenReturn(Optional.empty());
        return item;
    }

    private static String prPayload(String action, boolean merged, boolean draft, String branch, String mergedBy) {
        return """
            {
              "action": "%s",
              "repository": { "full_name": "datn-team/work-service" },
              "sender": { "id": 999 },
              "pull_request": {
                "id": 7001, "number": 42, "title": "Thêm đăng nhập OAuth",
                "html_url": "https://github.com/datn-team/work-service/pull/42",
                "merged": %s, "draft": %s,
                "head": { "ref": "%s" },
                "base": { "ref": "main" },
                "user": { "login": "dev1" },
                "merged_by": %s
              }
            }
            """.formatted(action, merged, draft, branch, mergedBy);
    }

    // ─── Khung "Phát triển" ───

    private WorkItem stubDevTask(String code, String summary) {
        WorkItem item = WorkItem.builder().id(UUID.randomUUID()).projectId(projectId).code(code).summary(summary).build();
        when(workItemRepository.findById(item.getId())).thenReturn(Optional.of(item));
        return item;
    }

    private void stubDevRepo(String branch) {
        projectRepo.setDefaultBranch(branch);
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.of(projectRepo));
    }

    @Test
    @DisplayName("tên nhánh gợi ý: bỏ dấu tiếng Việt, chữ thường, cắt 40 ký tự, không đuôi '-'")
    void testSuggestBranchName() {
        assertThat(GitHubIntegrationServiceImpl.suggestBranchName("FRONE-3", "Đăng nhập Google!")).isEqualTo("feat/FRONE-3-dang-nhap-google");
        assertThat(GitHubIntegrationServiceImpl.suggestBranchName("frone-3", "  ")).isEqualTo("feat/FRONE-3");
        assertThat(GitHubIntegrationServiceImpl.suggestBranchName("FRONE-3", null)).isEqualTo("feat/FRONE-3");
        String longName = GitHubIntegrationServiceImpl.suggestBranchName("FRONE-3",
                "Cấu hình hệ thống điều hướng cho toàn bộ ứng dụng web quản trị");
        assertThat(longName).startsWith("feat/FRONE-3-cau-hinh-he-thong").doesNotEndWith("-");
        assertThat(longName.length()).isLessThanOrEqualTo("feat/FRONE-3-".length() + 40);
    }

    @Test
    @DisplayName("development: dự án chưa liên kết repo thì linked=false")
    void testDevelopmentInfo_NotLinked() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập");
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.empty());

        assertThat(gitHubIntegrationService.getDevelopmentInfo(item.getId()).isLinked()).isFalse();
    }

    @Test
    @DisplayName("development: gợi ý tên nhánh, nhánh đích và danh sách PR / Issue đã liên kết")
    void testDevelopmentInfo_DevConvention() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập Google");
        stubDevRepo("develop");
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of(
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.PULL_REQUEST).githubNumber(21).status("OPEN").authorName("dev1").build(),
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.BRANCH).githubId("feat/old").build()));

        var info = gitHubIntegrationService.getDevelopmentInfo(item.getId());

        assertThat(info.isLinked()).isTrue();
        assertThat(info.getBranchName()).isEqualTo("feat/DATN-15-dang-nhap-google");
        assertThat(info.getBaseBranch()).isEqualTo("develop");
        assertThat(info.getLinks()).singleElement().satisfies(l -> assertThat(l.getAuthorName()).isEqualTo("dev1"));
        assertThat(info.isIssueLinked()).isFalse();
    }

    @Test
    @DisplayName("tạo Issue: gửi tiêu đề + mô tả có dấu ẩn datn-task, lưu liên kết ISSUE")
    void testCreateIssue_CreatesAndLinks() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập Google");
        item.setDescription("Dùng OAuth2");
        stubDevRepo("main");
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of());
        GitHubIssueDto created = new GitHubIssueDto();
        created.setId(99L);
        created.setNumber(7);
        created.setTitle("Đăng nhập Google");
        created.setHtmlUrl("https://github.com/datn-team/work-service/issues/7");
        when(gitHubApiClient.createIssue(eq("gho_mockToken123"), eq("datn-team"), eq("work-service"), eq("Đăng nhập Google"),
                argThat(b -> b.startsWith("Dùng OAuth2") && b.contains("Người được giao: Chưa giao")
                        && b.contains("<!-- datn-task:" + item.getId() + " -->")),
                eq(List.of())))
                .thenReturn(created);
        when(workItemGitHubLinkRepository.findByProjectIdAndLinkTypeAndGithubNumber(projectId, GitHubLinkType.ISSUE, 7))
                .thenReturn(Optional.empty());

        gitHubIntegrationService.createIssue(item.getId(), currentUserId);

        verify(workItemGitHubLinkRepository).saveAndFlush(argThat(l -> l.getLinkType() == GitHubLinkType.ISSUE
                && l.getGithubNumber() == 7 && item.getId().equals(l.getWorkItemId())));
    }

    private UUID assignDev(WorkItem item, String githubLogin, String fullName) {
        UUID devId = UUID.randomUUID();
        item.setAssigneeId(devId);
        when(userGitHubTokenRepository.findByUserId(devId)).thenReturn(githubLogin == null ? Optional.empty()
                : Optional.of(UserGitHubToken.builder().userId(devId).githubUsername(githubLogin).build()));
        com.datn.workservice.client.dto.UserResponse user = new com.datn.workservice.client.dto.UserResponse();
        user.setKeycloakId(devId.toString());
        user.setUsername("dev");
        user.setFirstName(fullName);
        com.datn.common.dto.ApiResponse<List<com.datn.workservice.client.dto.UserResponse>> res =
                new com.datn.common.dto.ApiResponse<>();
        res.setData(List.of(user));
        lenient().when(identityClient.getUsersByIds(List.of(devId))).thenReturn(res);
        return devId;
    }

    @Test
    @DisplayName("tạo Issue: assign cho tài khoản GitHub của người được giao, mô tả ghi tên người đó")
    void testCreateIssue_AssignsLinkedAssignee() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập Google");
        stubDevRepo("main");
        assignDev(item, "dev-a", "An");
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of());
        GitHubIssueDto created = new GitHubIssueDto();
        created.setNumber(8);
        when(gitHubApiClient.createIssue(anyString(), anyString(), anyString(), anyString(),
                argThat(b -> b.contains("Người được giao: An")), eq(List.of("dev-a")))).thenReturn(created);

        gitHubIntegrationService.createIssue(item.getId(), currentUserId);

        verify(gitHubApiClient).createIssue(anyString(), anyString(), anyString(), anyString(), anyString(), eq(List.of("dev-a")));
    }

    @Test
    @DisplayName("tạo Issue: người được giao chưa liên kết GitHub thì không assign ai")
    void testCreateIssue_AssigneeNotLinked() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập Google");
        stubDevRepo("main");
        assignDev(item, null, "An");
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of());
        GitHubIssueDto created = new GitHubIssueDto();
        created.setNumber(8);
        when(gitHubApiClient.createIssue(anyString(), anyString(), anyString(), anyString(), anyString(), eq(List.of())))
                .thenReturn(created);

        gitHubIntegrationService.createIssue(item.getId(), currentUserId);

        verify(gitHubApiClient).createIssue(anyString(), anyString(), anyString(), anyString(), anyString(), eq(List.of()));
    }

    @Test
    @DisplayName("đổi người được giao: Issue liên kết đổi assignee; hủy giao thì gỡ hết")
    void testSyncAssigneeToGitHub() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập");
        stubDevRepo("main");
        projectRepo.setConnectedByUserId(currentUserId);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of(
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.ISSUE).githubNumber(7).build(),
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.PULL_REQUEST).githubNumber(21).build()));
        UUID devId = UUID.randomUUID();
        when(userGitHubTokenRepository.findByUserId(devId))
                .thenReturn(Optional.of(UserGitHubToken.builder().userId(devId).githubUsername("dev-a").build()));

        gitHubIntegrationService.syncAssigneeToGitHub(item.getId(), devId, currentUserId);
        gitHubIntegrationService.syncAssigneeToGitHub(item.getId(), null, currentUserId);

        verify(gitHubApiClient).setIssueAssignees("gho_mockToken123", "datn-team", "work-service", 7, List.of("dev-a"));
        verify(gitHubApiClient).setIssueAssignees("gho_mockToken123", "datn-team", "work-service", 7, List.of());
        verify(gitHubApiClient, never()).setIssueAssignees(anyString(), anyString(), anyString(), eq(21), anyList());
    }

    @Test
    @DisplayName("đổi người được giao: Task chưa có Issue thì không gọi GitHub")
    void testSyncAssigneeToGitHub_NoIssue() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập");
        stubDevRepo("main");
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of());

        gitHubIntegrationService.syncAssigneeToGitHub(item.getId(), UUID.randomUUID(), currentUserId);

        verifyNoInteractions(gitHubApiClient);
    }

    @Test
    @DisplayName("sửa tiêu đề / mô tả Task: Issue liên kết được sửa theo, PR không bị đụng")
    void testSyncContentToGitHub() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập");
        stubDevRepo("main");
        projectRepo.setConnectedByUserId(currentUserId);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));
        WorkItemGitHubLink issueLink = WorkItemGitHubLink.builder().linkType(GitHubLinkType.ISSUE).githubNumber(7).build();
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of(
                issueLink,
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.PULL_REQUEST).githubNumber(21).build()));
        when(gitHubApiClient.updateIssueContent(anyString(), anyString(), anyString(), anyInt(), any(), any())).thenReturn(true);

        gitHubIntegrationService.syncContentToGitHub(item.getId(), "Đăng nhập Google", "Mô tả mới", currentUserId);

        verify(gitHubApiClient).updateIssueContent("gho_mockToken123", "datn-team", "work-service", 7, "Đăng nhập Google", "Mô tả mới");
        verify(gitHubApiClient, never()).updateIssueContent(anyString(), anyString(), anyString(), eq(21), any(), any());
        assertThat(issueLink.getTitle()).isEqualTo("Đăng nhập Google");
    }

    @Test
    @DisplayName("sửa mô tả Task: tắt đồng bộ Issue thì không gọi GitHub")
    void testSyncContentToGitHub_SyncDisabled() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập");
        stubDevRepo("main");
        projectRepo.setSyncIssuesEnabled(false);

        gitHubIntegrationService.syncContentToGitHub(item.getId(), null, "Mô tả mới", currentUserId);

        verifyNoInteractions(gitHubApiClient);
    }

    private String assigneePayload(String action, long assigneeGithubId, long senderGithubId) {
        return "{ \"action\": \"" + action + "\", \"repository\": { \"full_name\": \"datn-team/work-service\" },"
                + " \"issue\": { \"id\": 99, \"number\": 7, \"title\": \"Đăng nhập\", \"state\": \"open\" },"
                + " \"assignee\": { \"id\": " + assigneeGithubId + ", \"login\": \"dev-a\" },"
                + " \"sender\": { \"id\": " + senderGithubId + " } }";
    }

    private WorkItem stubAssigneeWebhook(UUID currentAssignee) {
        WorkItem item = WorkItem.builder().id(UUID.randomUUID()).projectId(projectId).code("DATN-15")
                .assigneeId(currentAssignee).build();
        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service")).thenReturn(List.of(projectRepo));
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), eq("secret-xyz"))).thenReturn(true);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(workItemGitHubLinkRepository.findByProjectIdAndLinkTypeAndGithubNumber(projectId, GitHubLinkType.ISSUE, 7))
                .thenReturn(Optional.of(WorkItemGitHubLink.builder().workItemId(item.getId())
                        .linkType(GitHubLinkType.ISSUE).githubNumber(7).build()));
        lenient().when(workItemRepository.findById(item.getId())).thenReturn(Optional.of(item));
        return item;
    }

    private void mapMember(long githubId, UUID userId) {
        when(userGitHubTokenRepository.findFirstByGithubUserId(githubId))
                .thenReturn(Optional.of(UserGitHubToken.builder().userId(userId).build()));
        when(projectMemberService.hasPermission(projectId, userId, PermissionKey.PROJECT_VIEW)).thenReturn(true);
        lenient().when(projectMemberService.hasPermission(projectId, userId, PermissionKey.ISSUE_TRANSITION)).thenReturn(true);
    }

    @Test
    @DisplayName("webhook issues.assigned: tài khoản đã liên kết thì Task đổi người được giao, có ghi lịch sử")
    void testIssueAssigned_UpdatesTaskAssignee() {
        UUID devId = UUID.randomUUID();
        WorkItem item = stubAssigneeWebhook(null);
        mapMember(555L, devId);
        when(userGitHubTokenRepository.findFirstByGithubUserId(777L)).thenReturn(Optional.empty());

        gitHubIntegrationService.handleWebhook("issues", "sig", assigneePayload("assigned", 555L, 777L));

        assertThat(item.getAssigneeId()).isEqualTo(devId);
        verify(workItemRepository).save(item);
        verify(workItemAuditService).recordAssigneeChange(item.getId(), null, devId, devId);
        verify(workItemNotifier).assigneeChanged(item, null, devId, devId);
    }

    @Test
    @DisplayName("webhook issues.assigned: tài khoản GitHub chưa liên kết thì giữ nguyên người được giao")
    void testIssueAssigned_UnlinkedGithubUser_Ignored() {
        UUID oldDev = UUID.randomUUID();
        WorkItem item = stubAssigneeWebhook(oldDev);
        when(userGitHubTokenRepository.findFirstByGithubUserId(555L)).thenReturn(Optional.empty());

        gitHubIntegrationService.handleWebhook("issues", "sig", assigneePayload("assigned", 555L, 777L));

        assertThat(item.getAssigneeId()).isEqualTo(oldDev);
        verify(workItemRepository, never()).save(any());
        verifyNoInteractions(workItemAuditService);
    }

    @Test
    @DisplayName("webhook issues.unassigned: chỉ gỡ khi đúng là người đang được giao")
    void testIssueUnassigned_OnlyCurrentAssignee() {
        UUID devId = UUID.randomUUID();
        UUID otherDev = UUID.randomUUID();
        WorkItem item = stubAssigneeWebhook(otherDev);
        mapMember(555L, devId);

        gitHubIntegrationService.handleWebhook("issues", "sig", assigneePayload("unassigned", 555L, 555L));
        assertThat(item.getAssigneeId()).isEqualTo(otherDev);

        item.setAssigneeId(devId);
        gitHubIntegrationService.handleWebhook("issues", "sig", assigneePayload("unassigned", 555L, 555L));
        assertThat(item.getAssigneeId()).isNull();
        verify(workItemAuditService).recordAssigneeChange(item.getId(), devId, null, devId);
    }

    @Test
    @DisplayName("development: hiện người được giao + GitHub, PR do người khác mở được đánh dấu")
    void testDevelopmentInfo_AssigneeAndPrAuthorMismatch() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập");
        stubDevRepo("main");
        UUID devId = assignDev(item, "dev-a", "An");
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of(
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.PULL_REQUEST).githubNumber(21).authorName("DEV-A").build(),
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.PULL_REQUEST).githubNumber(22).authorName("someone").build(),
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.ISSUE).githubNumber(7).authorName("someone").build()));

        var info = gitHubIntegrationService.getDevelopmentInfo(item.getId());

        assertThat(info.getAssigneeId()).isEqualTo(devId);
        assertThat(info.getAssigneeName()).isEqualTo("An");
        assertThat(info.getAssigneeGithubLogin()).isEqualTo("dev-a");
        assertThat(info.getLinks()).extracting(l -> l.isAuthorNotAssignee()).containsExactly(false, true, false);
    }

    @Test
    @DisplayName("tạo Issue: Task đã có Issue liên kết thì báo lỗi, không gọi GitHub")
    void testCreateIssue_AlreadyLinked() {
        WorkItem item = stubDevTask("DATN-15", "Đăng nhập");
        stubDevRepo("main");
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of(
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.ISSUE).githubNumber(3).build()));

        assertThatThrownBy(() -> gitHubIntegrationService.createIssue(item.getId(), currentUserId))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(gitHubApiClient);
    }

    @Test
    @DisplayName("webhook issues.opened có dấu datn-task: gắn vào Task gốc, không tạo Task mới")
    void testIssueOpened_WithDatnMarker_LinksExistingTask() {
        UUID originId = UUID.randomUUID();
        WorkItem origin = WorkItem.builder().id(originId).projectId(projectId).code("DATN-15").build();
        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service")).thenReturn(List.of(projectRepo));
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), eq("secret-xyz"))).thenReturn(true);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(workItemGitHubLinkRepository.findByProjectIdAndLinkTypeAndGithubNumber(projectId, GitHubLinkType.ISSUE, 7))
                .thenReturn(Optional.empty());
        when(workItemRepository.findById(originId)).thenReturn(Optional.of(origin));

        String payload = "{ \"action\": \"opened\", \"repository\": { \"full_name\": \"datn-team/work-service\" },"
                + " \"issue\": { \"id\": 99, \"number\": 7, \"title\": \"Đăng nhập\", \"state\": \"open\","
                + " \"html_url\": \"https://github.com/datn-team/work-service/issues/7\","
                + " \"body\": \"---\\nTạo từ DATN · DATN-15\\n<!-- datn-task:" + originId + " -->\" } }";
        gitHubIntegrationService.handleWebhook("issues", "sig", payload);

        verify(workItemGitHubLinkRepository).saveAndFlush(argThat(l -> originId.equals(l.getWorkItemId()) && l.getGithubNumber() == 7));
        verify(workItemRepository, never()).save(any());
    }

    private void mapGithubUser(long githubId, UUID userId) {
        when(userGitHubTokenRepository.findAllByGithubUserId(githubId))
                .thenReturn(List.of(UserGitHubToken.builder().userId(userId).accessTokenEncrypted("x").build()));
        when(projectMemberService.hasPermission(projectId, userId, PermissionKey.ISSUE_TRANSITION)).thenReturn(true);
    }

    @Test
    @DisplayName("pull_request.opened: nhánh feat/datn-15-... gắn PR vào DATN-15 và chuyển Task sang trạng thái Review")
    void testPullRequestOpened_MovesToReview() {
        WorkItem item = stubPrTask("DATN-15", todoStatus);
        UUID actorId = UUID.randomUUID();
        mapGithubUser(999L, actorId);
        when(workItemRepository.findById(item.getId())).thenReturn(Optional.of(item));
        when(statusRepository.findById(todoStatus.getId())).thenReturn(Optional.of(todoStatus));
        UUID reviewTransition = UUID.randomUUID();
        when(workflowEngineService.getAvailableTransitions(item.getId(), actorId)).thenReturn(List.of(
                AvailableTransitionResponse.builder().transitionId(UUID.randomUUID()).toStatusName("In Progress").toStatusCategory(StatusCategory.IN_PROGRESS).build(),
                AvailableTransitionResponse.builder().transitionId(reviewTransition).toStatusName("Code Review").toStatusCategory(StatusCategory.IN_PROGRESS).build(),
                AvailableTransitionResponse.builder().transitionId(UUID.randomUUID()).toStatusName("Done").toStatusCategory(StatusCategory.DONE).build()
        ));
        when(workflowEngineService.executeTransition(eq(item.getId()), eq(reviewTransition), any(), eq(actorId))).thenReturn(item);

        gitHubIntegrationService.handleWebhook("pull_request", "sig",
                prPayload("opened", false, false, "feat/datn-15-oauth", "null"));

        verify(workItemGitHubLinkRepository).save(argThat(l -> l.getLinkType() == GitHubLinkType.PULL_REQUEST
                && l.getGithubNumber() == 42 && "OPEN".equals(l.getStatus()) && projectId.equals(l.getProjectId())));
        verify(workflowEngineService).executeTransition(eq(item.getId()), eq(reviewTransition), any(), eq(actorId));
    }

    @Test
    @DisplayName("pull_request.closed + merged: hoàn thành Task với tư cách người merge (không phải sender)")
    void testPullRequestMerged_CompletesAsMerger() {
        WorkItem item = stubPrTask("DATN-15", todoStatus);
        UUID mergerUserId = UUID.randomUUID();
        mapGithubUser(555L, mergerUserId);
        when(workItemRepository.findById(item.getId())).thenReturn(Optional.of(item));
        when(statusRepository.findById(todoStatus.getId())).thenReturn(Optional.of(todoStatus));
        UUID doneTransition = UUID.randomUUID();
        when(workflowEngineService.getAvailableTransitions(item.getId(), mergerUserId)).thenReturn(List.of(
                AvailableTransitionResponse.builder().transitionId(doneTransition).toStatusName("Done").toStatusCategory(StatusCategory.DONE).build()
        ));
        when(workflowEngineService.executeTransition(eq(item.getId()), eq(doneTransition), any(), eq(mergerUserId))).thenReturn(item);

        gitHubIntegrationService.handleWebhook("pull_request", "sig",
                prPayload("closed", true, false, "fix/other", "{ \"id\": 555 }").replace("Thêm đăng nhập OAuth", "Closes DATN-15 sửa lỗi"));

        verify(workItemGitHubLinkRepository).save(argThat(l -> "MERGED".equals(l.getStatus())));
        verify(workflowEngineService).executeTransition(eq(item.getId()), eq(doneTransition),
                argThat(r -> "DONE".equals(r.getResolution())), eq(mergerUserId));
        verify(userGitHubTokenRepository, never()).findAllByGithubUserId(999L);
    }

    private static UserGitHubToken tokenOf(UUID userId) {
        return UserGitHubToken.builder().userId(userId).accessTokenEncrypted("x").build();
    }

    private void assertSharedGithubAccountMergesAsMember(boolean leadFirst) {
        WorkItem item = stubPrTask("DATN-15", todoStatus);
        UUID leadId = UUID.randomUUID();
        UUID memberId = UUID.randomUUID();
        when(userGitHubTokenRepository.findAllByGithubUserId(555L))
                .thenReturn(leadFirst ? List.of(tokenOf(leadId), tokenOf(memberId)) : List.of(tokenOf(memberId), tokenOf(leadId)));
        when(projectMemberService.hasPermission(projectId, leadId, PermissionKey.ISSUE_TRANSITION)).thenReturn(true);
        when(projectMemberService.hasPermission(projectId, memberId, PermissionKey.ISSUE_TRANSITION)).thenReturn(true);
        when(projectMemberService.hasPermission(projectId, leadId, PermissionKey.PROJECT_ADMIN)).thenReturn(true);
        when(projectMemberService.hasPermission(projectId, memberId, PermissionKey.PROJECT_ADMIN)).thenReturn(false);
        when(workItemRepository.findById(item.getId())).thenReturn(Optional.of(item));
        when(statusRepository.findById(todoStatus.getId())).thenReturn(Optional.of(todoStatus));
        when(workflowEngineService.getAvailableTransitions(item.getId(), memberId)).thenReturn(List.of(
                AvailableTransitionResponse.builder().transitionId(UUID.randomUUID()).toStatusName("Done").toStatusCategory(StatusCategory.DONE).build()));
        when(workflowEngineService.executeTransition(eq(item.getId()), any(), any(), eq(memberId))).thenReturn(item);

        gitHubIntegrationService.handleWebhook("pull_request", "sig", mergedPr("feat/DATN-15-ui", "Làm giao diện"));

        verify(workflowEngineService).executeTransition(eq(item.getId()), any(), any(), eq(memberId));
        verify(workflowEngineService, never()).executeTransition(any(), any(), any(), eq(leadId));
    }

    @Test
    @DisplayName("một GitHub gắn với cả Admin và thành viên (Admin đứng trước): chọn thành viên, không tự hoàn thành thay Admin")
    void testMergedPr_SharedGithubAccount_LeadFirst_ActsAsMember() {
        assertSharedGithubAccountMergesAsMember(true);
    }

    @Test
    @DisplayName("một GitHub gắn với cả Admin và thành viên (thành viên đứng trước): kết quả giống hệt, không phụ thuộc thứ tự")
    void testMergedPr_SharedGithubAccount_MemberFirst_ActsAsMember() {
        assertSharedGithubAccountMergesAsMember(false);
    }

    @Test
    @DisplayName("một GitHub gắn với 2 tài khoản DATN nhưng chỉ một người thuộc dự án: dùng người thuộc dự án")
    void testMergedPr_SharedGithubAccount_OnlyProjectMemberCounts() {
        WorkItem item = stubPrTask("DATN-15", todoStatus);
        UUID outsiderId = UUID.randomUUID();
        UUID insiderId = UUID.randomUUID();
        when(userGitHubTokenRepository.findAllByGithubUserId(555L)).thenReturn(List.of(tokenOf(outsiderId), tokenOf(insiderId)));
        when(projectMemberService.hasPermission(projectId, outsiderId, PermissionKey.ISSUE_TRANSITION)).thenReturn(false);
        when(projectMemberService.hasPermission(projectId, insiderId, PermissionKey.ISSUE_TRANSITION)).thenReturn(true);
        when(workItemRepository.findById(item.getId())).thenReturn(Optional.of(item));
        when(statusRepository.findById(todoStatus.getId())).thenReturn(Optional.of(todoStatus));
        when(workflowEngineService.getAvailableTransitions(item.getId(), insiderId)).thenReturn(List.of(
                AvailableTransitionResponse.builder().transitionId(UUID.randomUUID()).toStatusName("Done").toStatusCategory(StatusCategory.DONE).build()));
        when(workflowEngineService.executeTransition(eq(item.getId()), any(), any(), eq(insiderId))).thenReturn(item);

        gitHubIntegrationService.handleWebhook("pull_request", "sig", mergedPr("feat/DATN-15-ui", "Làm giao diện"));

        verify(workflowEngineService).executeTransition(eq(item.getId()), any(), any(), eq(insiderId));
    }

    private void stubMergeAsAdmin(WorkItem item) {
        mapGithubUser(555L, currentUserId);
        when(workItemRepository.findById(item.getId())).thenReturn(Optional.of(item));
        when(statusRepository.findById(todoStatus.getId())).thenReturn(Optional.of(todoStatus));
        when(workflowEngineService.getAvailableTransitions(item.getId(), currentUserId)).thenReturn(List.of(
                AvailableTransitionResponse.builder().transitionId(UUID.randomUUID()).toStatusName("Done").toStatusCategory(StatusCategory.DONE).build()
        ));
        when(workflowEngineService.executeTransition(eq(item.getId()), any(), any(), eq(currentUserId))).thenReturn(item);
    }

    private static String mergedPr(String branch, String title) {
        return prPayload("closed", true, false, branch, "{ \"id\": 555 }").replace("Thêm đăng nhập OAuth", title);
    }

    private static WorkItemGitHubLink prLink(int number, String status) {
        return WorkItemGitHubLink.builder().linkType(GitHubLinkType.PULL_REQUEST).githubNumber(number).status(status).build();
    }

    @Test
    @DisplayName("merge PR chỉ nhắc mã trong tên nhánh (không cần Closes/Fixes): hoàn thành Task")
    void testMergedPr_MentionOnly_Completes() {
        WorkItem item = stubPrTask("DATN-15", todoStatus);
        stubMergeAsAdmin(item);

        gitHubIntegrationService.handleWebhook("pull_request", "sig", mergedPr("feat/DATN-15-ui", "Làm giao diện phần 1"));

        verify(workItemGitHubLinkRepository).save(argThat(l -> "MERGED".equals(l.getStatus())));
        verify(workflowEngineService).executeTransition(eq(item.getId()), any(),
                argThat(r -> "DONE".equals(r.getResolution())), eq(currentUserId));
    }

    @Test
    @DisplayName("nhánh fix/DATN-15 cũng được tính: không còn khái niệm từ khoá đóng")
    void testMergedPr_FixBranchPrefix_Completes() {
        WorkItem item = stubPrTask("DATN-15", todoStatus);
        stubMergeAsAdmin(item);

        gitHubIntegrationService.handleWebhook("pull_request", "sig", mergedPr("fix/DATN-15-login", "Sửa lỗi đăng nhập"));

        verify(workflowEngineService).executeTransition(eq(item.getId()), any(), any(), eq(currentUserId));
    }

    @Test
    @DisplayName("PR nhắc nhiều mã Task: merge xong cả hai Task cùng được chuyển")
    void testMergedPr_MultipleCodes_AllMoved() {
        WorkItem item15 = stubPrTask("DATN-15", todoStatus);
        WorkItem item16 = WorkItem.builder().id(UUID.randomUUID()).projectId(projectId).code("DATN-16").statusId(todoStatus.getId()).build();
        when(workItemRepository.findByProjectIdAndCode(projectId, "DATN-16")).thenReturn(Optional.of(item16));
        stubMergeAsAdmin(item15);
        stubMergeAsAdmin(item16);

        gitHubIntegrationService.handleWebhook("pull_request", "sig", mergedPr("feat/x", "DATN-15 và DATN-16"));

        verify(workflowEngineService).executeTransition(eq(item15.getId()), any(), any(), eq(currentUserId));
        verify(workflowEngineService).executeTransition(eq(item16.getId()), any(), any(), eq(currentUserId));
        verify(workItemGitHubLinkRepository, times(2)).save(argThat(l -> "MERGED".equals(l.getStatus())));
    }

    @Test
    @DisplayName("Task còn PR khác đang mở: merge một PR chỉ cập nhật liên kết, chưa hoàn thành Task")
    void testMergedPr_OtherPrStillOpen_KeepsStatus() {
        WorkItem item = stubPrTask("DATN-15", todoStatus);
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId()))
                .thenReturn(List.of(prLink(43, "OPEN"), prLink(42, "MERGED")));

        gitHubIntegrationService.handleWebhook("pull_request", "sig", mergedPr("feat/DATN-15-ui", "Làm giao diện phần 1"));

        verify(workItemGitHubLinkRepository).save(argThat(l -> "MERGED".equals(l.getStatus())));
        verifyNoInteractions(workflowEngineService);
    }

    @Test
    @DisplayName("PR cuối cùng: các PR khác đã merge / đóng (Issue đang mở không tính) thì Task được hoàn thành")
    void testMergedPr_LastPr_Completes() {
        WorkItem item = stubPrTask("DATN-15", todoStatus);
        stubMergeAsAdmin(item);
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(item.getId())).thenReturn(List.of(
                prLink(42, "OPEN"), // chính PR vừa merge, bản ghi cũ chưa kịp đổi trạng thái
                prLink(41, "MERGED"),
                prLink(40, "CLOSED"),
                WorkItemGitHubLink.builder().linkType(GitHubLinkType.ISSUE).githubNumber(7).status("OPEN").build()));

        gitHubIntegrationService.handleWebhook("pull_request", "sig", mergedPr("feat/DATN-15-ui", "Làm giao diện phần 2"));

        verify(workflowEngineService).executeTransition(eq(item.getId()), any(),
                argThat(r -> "DONE".equals(r.getResolution())), eq(currentUserId));
    }

    @Test
    @DisplayName("PR đóng mà không merge: chỉ cập nhật liên kết CLOSED, không đổi trạng thái Task")
    void testClosedWithoutMerge_LinkOnly() {
        stubPrTask("DATN-15", todoStatus);

        gitHubIntegrationService.handleWebhook("pull_request", "sig",
                prPayload("closed", false, false, "feat/DATN-15-ui", "null"));

        verify(workItemGitHubLinkRepository).save(argThat(l -> "CLOSED".equals(l.getStatus())));
        verifyNoInteractions(workflowEngineService);
    }

    @Test
    @DisplayName("pull_request merge vào nhánh khác nhánh đích: chỉ gắn liên kết, không hoàn thành Task")
    void testPullRequestMergedIntoOtherBranch_LinkOnly() {
        stubPrTask("DATN-15", todoStatus);

        gitHubIntegrationService.handleWebhook("pull_request", "sig",
                prPayload("closed", true, false, "feat/DATN-15", "{ \"id\": 555 }")
                        .replace("\"base\": { \"ref\": \"main\" }", "\"base\": { \"ref\": \"develop\" }"));

        verify(workItemGitHubLinkRepository).save(argThat(l -> "MERGED".equals(l.getStatus())));
        verifyNoInteractions(workflowEngineService);
    }

    private void stubConnect(String githubDefault, String... branches) {
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));
        when(gitHubApiClient.getRepository("gho_mockToken123", "datn-team", "work-service")).thenReturn(GitHubRepoDto.builder()
                .fullName("datn-team/work-service")
                .htmlUrl("https://github.com/datn-team/work-service")
                .defaultBranch(githubDefault)
                .build());
        lenient().when(gitHubApiClient.listBranches("gho_mockToken123", "datn-team", "work-service")).thenReturn(
                Arrays.stream(branches).map(b -> GitHubBranchDto.builder().name(b).build()).toList());
    }

    @Test
    @DisplayName("connectRepository: lưu nhánh đích người dùng chọn khi nhánh tồn tại trên repo")
    void testConnect_UsesChosenBranch() {
        stubConnect("main", "main", "develop");

        gitHubIntegrationService.connectRepository(projectId, ConnectRepoRequest.builder()
                .repoFullName("datn-team/work-service")
                .repoUrl("https://github.com/datn-team/work-service")
                .defaultBranch("develop")
                .build(), currentUserId);

        verify(projectGitHubRepoRepository).save(argThat(r -> "develop".equals(r.getDefaultBranch())));
    }

    @Test
    @DisplayName("connectRepository: nhánh không tồn tại thì báo lỗi, không lưu gì")
    void testConnect_UnknownBranch_Rejected() {
        stubConnect("main", "main");

        assertThatThrownBy(() -> gitHubIntegrationService.connectRepository(projectId, ConnectRepoRequest.builder()
                .repoFullName("datn-team/work-service")
                .repoUrl("https://github.com/datn-team/work-service")
                .defaultBranch("release")
                .build(), currentUserId))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("release");
        verify(projectGitHubRepoRepository, never()).save(any());
    }

    @Test
    @DisplayName("connectRepository: không chọn nhánh thì dùng nhánh mặc định trên GitHub")
    void testConnect_NoBranch_UsesGithubDefault() {
        stubConnect("trunk");

        gitHubIntegrationService.connectRepository(projectId, ConnectRepoRequest.builder()
                .repoFullName("datn-team/work-service")
                .repoUrl("https://github.com/datn-team/work-service")
                .build(), currentUserId);

        verify(projectGitHubRepoRepository).save(argThat(r -> "trunk".equals(r.getDefaultBranch())));
        verify(gitHubApiClient, never()).listBranches(any(), any(), any());
    }

    @Test
    @DisplayName("pull_request draft: chỉ gắn liên kết, không chuyển trạng thái")
    void testPullRequestDraft_LinkOnly() {
        stubPrTask("DATN-15", todoStatus);

        gitHubIntegrationService.handleWebhook("pull_request", "sig",
                prPayload("opened", false, true, "feat/DATN-15", "null"));

        verify(workItemGitHubLinkRepository).save(argThat(l -> l.getLinkType() == GitHubLinkType.PULL_REQUEST));
        verifyNoInteractions(workflowEngineService);
    }

    @Test
    @DisplayName("pull_request không nhắc mã Task: bỏ qua; mã của dự án khác (XDATN-15) không bị nhận nhầm")
    void testPullRequestWithoutTaskCode_Ignored() {
        when(projectGitHubRepoRepository.findAllByRepoFullNameIgnoreCase("datn-team/work-service")).thenReturn(List.of(projectRepo));
        when(gitHubWebhookSignatureValidator.isValidSignature(anyString(), anyString(), eq("secret-xyz"))).thenReturn(true);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));

        gitHubIntegrationService.handleWebhook("pull_request", "sig",
                prPayload("opened", false, false, "feat/XDATN-15-login", "null"));

        verify(workItemRepository, never()).findByProjectIdAndCode(any(), any());
        verify(workItemGitHubLinkRepository, never()).save(any());
        verifyNoInteractions(workflowEngineService);
    }

    @Test
    @DisplayName("syncWorkItemStatusToGitHub: Task chuyển sang DONE -> gọi API đóng Issue trên GitHub")
    void testSyncWorkItemStatusToGitHub_DoneClosesIssue() {
        UUID workItemId = UUID.randomUUID();
        WorkItem item = WorkItem.builder()
                .id(workItemId)
                .projectId(projectId)
                .code("DATN-15")
                .build();

        WorkItemGitHubLink link = WorkItemGitHubLink.builder()
                .id(UUID.randomUUID())
                .workItemId(workItemId)
                .linkType(GitHubLinkType.ISSUE)
                .githubNumber(15)
                .status("OPEN")
                .build();

        when(workItemRepository.findById(workItemId)).thenReturn(Optional.of(item));
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.of(projectRepo));
        when(workItemGitHubLinkRepository.findByWorkItemIdOrderByCreatedAtDesc(workItemId)).thenReturn(List.of(link));
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));
        when(gitHubApiClient.updateIssueState("gho_mockToken123", "datn-team", "work-service", 15, "closed")).thenReturn(true);

        gitHubIntegrationService.syncWorkItemStatusToGitHub(workItemId, StatusCategory.IN_PROGRESS, StatusCategory.DONE, currentUserId);

        verify(gitHubApiClient).updateIssueState("gho_mockToken123", "datn-team", "work-service", 15, "closed");
        assertThat(link.getStatus()).isEqualTo("CLOSED");
        verify(workItemGitHubLinkRepository).save(link);
    }

    @Test
    @DisplayName("disconnectRepository: xoá liên kết Issue / PR của dự án để repo nối sau không khớp nhầm số")
    void testDisconnect_DeletesLinks() {
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.of(projectRepo));

        gitHubIntegrationService.disconnectRepository(projectId, currentUserId);

        verify(workItemGitHubLinkRepository).deleteByProjectId(projectId);
        verify(projectGitHubRepoRepository).delete(projectRepo);
    }

    @Test
    @DisplayName("unlinkUserAccount: dự án KHÁC còn dùng token thì giữ token, repo dự án kia không bị đụng")
    void testUnlink_KeepsTokenWhileOtherProjectUsesIt() {
        UUID otherProjectId = UUID.randomUUID();
        projectRepo.setProjectId(otherProjectId);
        project.setId(otherProjectId);
        when(projectGitHubRepoRepository.findAllByConnectedByUserId(currentUserId)).thenReturn(List.of(projectRepo));
        when(projectRepository.findAllById(List.of(otherProjectId))).thenReturn(List.of(project));

        List<String> stillUsedBy = gitHubIntegrationService.unlinkUserAccount(projectId, currentUserId);

        assertThat(stillUsedBy).containsExactly("DATN Core Platform");
        verify(gitHubApiClient, never()).revokeToken(any());
        verify(userGitHubTokenRepository, never()).delete(any());
        verify(projectGitHubRepoRepository, never()).delete(any());
    }

    @Test
    @DisplayName("unlinkUserAccount: 2 dự án cùng dùng token, huỷ ở dự án 1 thì chỉ ngắt repo dự án 1")
    void testUnlink_TwoProjects_OnlyCurrentDisconnected() {
        UUID otherProjectId = UUID.randomUUID();
        ProjectGitHubRepo otherRepo = ProjectGitHubRepo.builder()
                .id(UUID.randomUUID()).projectId(otherProjectId).connectedByUserId(currentUserId).build();
        Project other = Project.builder().id(otherProjectId).name("Dự án 2").key("DA2").build();
        when(projectGitHubRepoRepository.findAllByConnectedByUserId(currentUserId)).thenReturn(List.of(projectRepo, otherRepo));
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.of(projectRepo));
        when(projectRepository.findAllById(List.of(otherProjectId))).thenReturn(List.of(other));

        List<String> stillUsedBy = gitHubIntegrationService.unlinkUserAccount(projectId, currentUserId);

        assertThat(stillUsedBy).containsExactly("Dự án 2");
        verify(projectGitHubRepoRepository).delete(projectRepo);
        verify(projectGitHubRepoRepository, never()).delete(otherRepo);
        verify(userGitHubTokenRepository, never()).delete(any());
    }

    @Test
    @DisplayName("unlinkUserAccount: chỉ dự án hiện tại dùng token thì ngắt repo dự án này rồi thu hồi token")
    void testUnlink_OnlyCurrentProject_DisconnectsThenRevokes() {
        when(projectGitHubRepoRepository.findAllByConnectedByUserId(currentUserId)).thenReturn(List.of(projectRepo));
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.of(projectRepo));
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));

        gitHubIntegrationService.unlinkUserAccount(projectId, currentUserId);

        verify(workItemGitHubLinkRepository).deleteByProjectId(projectId);
        verify(projectGitHubRepoRepository).delete(projectRepo);
        verify(gitHubApiClient).revokeToken("gho_mockToken123");
        verify(userGitHubTokenRepository).delete(userToken);
    }

    @Test
    @DisplayName("unlinkUserAccount: không còn dự án nào dùng token thì thu hồi phía GitHub rồi xoá")
    void testUnlink_RevokesAndDeletes() {
        when(projectGitHubRepoRepository.findAllByConnectedByUserId(currentUserId)).thenReturn(List.of());
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.of(userToken));

        gitHubIntegrationService.unlinkUserAccount(projectId, currentUserId);

        verify(gitHubApiClient).revokeToken("gho_mockToken123");
        verify(userGitHubTokenRepository).delete(userToken);
        verify(projectGitHubRepoRepository, never()).delete(any());
    }

    @Test
    @DisplayName("người kết nối repo đã bị gỡ khỏi dự án: không dùng token của họ nữa")
    void testRemovedConnectorTokenNotUsed() {
        UUID removed = UUID.randomUUID();
        projectRepo.setConnectedByUserId(removed);
        project.setLeadUserId(null);
        when(projectRepository.findById(projectId)).thenReturn(Optional.of(project));
        when(projectGitHubRepoRepository.findByProjectId(projectId)).thenReturn(Optional.of(projectRepo));
        when(projectMemberService.hasPermission(projectId, removed, PermissionKey.PROJECT_VIEW)).thenReturn(false);
        when(userGitHubTokenRepository.findByUserId(currentUserId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gitHubIntegrationService.syncIssues(projectId, currentUserId))
                .isInstanceOf(BadRequestException.class);
        verify(userGitHubTokenRepository, never()).findByUserId(removed);
        verifyNoInteractions(gitHubApiClient);
    }
}
