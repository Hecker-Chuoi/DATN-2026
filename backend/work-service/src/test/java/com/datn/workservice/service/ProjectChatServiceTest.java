package com.datn.workservice.service;

import com.datn.common.exception.BadRequestException;
import com.datn.common.exception.ResourceNotFoundException;
import com.datn.workservice.client.IdentityClient;
import com.datn.workservice.dto.response.ChatMessageResponse;
import com.datn.workservice.dto.response.ChatPageResponse;
import com.datn.workservice.entity.Project;
import com.datn.workservice.entity.ProjectChatMessage;
import com.datn.workservice.entity.ProjectChatRead;
import com.datn.workservice.entity.Status;
import com.datn.workservice.entity.WorkItem;
import com.datn.workservice.entity.WorkItemType;
import com.datn.workservice.enums.PermissionKey;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.notification.ChatNotifier;
import com.datn.workservice.notification.NotificationRecipientResolver;
import com.datn.workservice.realtime.WorkItemRealtimePublisher;
import com.datn.workservice.repository.ProjectChatMessageRepository;
import com.datn.workservice.repository.ProjectChatReadRepository;
import com.datn.workservice.repository.ProjectRepository;
import com.datn.workservice.repository.StatusRepository;
import com.datn.workservice.repository.WorkItemRepository;
import com.datn.workservice.repository.WorkItemTypeRepository;
import com.datn.workservice.service.impl.ProjectChatServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anySet;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectChatServiceTest {

    private static final UUID PROJECT_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID AN = UUID.fromString("14f45571-7ec4-4270-ab92-47d84cb3e774");
    private static final UUID BINH = UUID.fromString("bda4676c-a23b-41fe-933e-421ec4cdad33");
    private static final UUID CHI = UUID.fromString("cccc4676-a23b-41fe-933e-421ec4cdad33");
    private static final UUID ITEM_IN = UUID.fromString("0e3d1a52-6a52-4f0e-9c1d-2b7f6f3b1a10");
    private static final UUID ITEM_OUT = UUID.fromString("0e3d1a52-6a52-4f0e-9c1d-2b7f6f3b1a11");

    @Mock private ProjectChatMessageRepository messageRepository;
    @Mock private ProjectChatReadRepository readRepository;
    @Mock private ProjectRepository projectRepository;
    @Mock private WorkItemRepository workItemRepository;
    @Mock private WorkItemTypeRepository typeRepository;
    @Mock private StatusRepository statusRepository;
    @Mock private IdentityClient identityClient;
    @Mock private ProjectAccessService projectAccessService;
    @Mock private NotificationRecipientResolver recipientResolver;
    @Mock private ChatNotifier chatNotifier;
    @Mock private WorkItemRealtimePublisher realtime;

    @InjectMocks private ProjectChatServiceImpl service;

    private Project project;

    @BeforeEach
    void setUp() {
        project = Project.builder().id(PROJECT_ID).key("MOC").name("Mộc Coffee").build();
        lenient().when(projectRepository.findById(PROJECT_ID)).thenReturn(Optional.of(project));
        lenient().when(messageRepository.save(any(ProjectChatMessage.class))).thenAnswer(inv -> {
            ProjectChatMessage m = inv.getArgument(0);
            if (m.getId() == null) m.setId(UUID.randomUUID());
            if (m.getCreatedAt() == null) m.setCreatedAt(LocalDateTime.now());
            return m;
        });
        lenient().when(readRepository.findById(any())).thenReturn(Optional.empty());
    }

    private static ProjectChatMessage message(UUID sender, String body, LocalDateTime at) {
        return ProjectChatMessage.builder().id(UUID.randomUUID()).projectId(PROJECT_ID).senderId(sender)
                .body(body).createdAt(at).build();
    }

    // ─── Gửi ───

    @Test
    void send_keepsOnlyMemberAndSameProjectTags_notifiesMentionedExceptSender() {
        // An và Bình được nhắc, nhưng chỉ Bình là thành viên; MOC-2 thuộc dự án, MOC-9 thì không
        when(recipientResolver.onlyMembers(any(), anySet())).thenReturn(Set.of(BINH));
        WorkItem inside = WorkItem.builder().id(ITEM_IN).projectId(PROJECT_ID).typeId(UUID.randomUUID())
                .statusId(UUID.randomUUID()).code("MOC-2").summary("Khảo sát").build();
        WorkItem outside = WorkItem.builder().id(ITEM_OUT).projectId(UUID.randomUUID()).code("MOC-9").summary("Bí mật").build();
        when(workItemRepository.findAllById(any())).thenReturn(List.of(inside, outside));
        when(typeRepository.findAllById(any())).thenReturn(List.of(
                WorkItemType.builder().id(inside.getTypeId()).name("Công việc").code("TASK").hierarchyLevel(0).build()));
        when(statusRepository.findAllById(any())).thenReturn(List.of(
                Status.builder().id(inside.getStatusId()).name("Đang làm").category(StatusCategory.IN_PROGRESS).build()));

        String body = "  @[An](" + AN + ") @[Bình](" + BINH + ") xem #[MOC-2](" + ITEM_IN + ") và #[MOC-9](" + ITEM_OUT + ")  ";
        ChatMessageResponse res = service.send(PROJECT_ID, body, CHI);

        String expected = "@An @[Bình](" + BINH + ") xem #[MOC-2](" + ITEM_IN + ") và #MOC-9";
        assertThat(res.getBody()).isEqualTo(expected);
        assertThat(res.getSenderId()).isEqualTo(CHI);
        assertThat(res.getItems()).hasSize(1);
        assertThat(res.getItems().get(0).getCode()).isEqualTo("MOC-2");
        assertThat(res.getItems().get(0).getStatusCategory()).isEqualTo("IN_PROGRESS");

        ArgumentCaptor<Set<UUID>> mentioned = ArgumentCaptor.forClass(Set.class);
        verify(chatNotifier).mentioned(eq(project), any(ProjectChatMessage.class), mentioned.capture(), eq(CHI));
        assertThat(mentioned.getValue()).containsExactly(BINH);
        verify(realtime).chatChanged(eq(PROJECT_ID), eq("CREATED"), any(), eq(CHI));
        verify(readRepository).save(any(ProjectChatRead.class)); // người gửi coi như đã đọc tới đây
    }

    @Test
    void send_doesNotNotifyWhenMentioningYourself() {
        when(recipientResolver.onlyMembers(any(), anySet())).thenReturn(Set.of(CHI));
        service.send(PROJECT_ID, "@[Chi](" + CHI + ") ghi chú", CHI);

        ArgumentCaptor<Set<UUID>> mentioned = ArgumentCaptor.forClass(Set.class);
        verify(chatNotifier).mentioned(any(), any(), mentioned.capture(), eq(CHI));
        assertThat(mentioned.getValue()).isEmpty();
    }

    @Test
    void send_rejectsBlankBodyAndDeletedProject() {
        assertThatThrownBy(() -> service.send(PROJECT_ID, "   ", AN)).isInstanceOf(BadRequestException.class);
        verify(messageRepository, never()).save(any());

        project.setDeletedAt(LocalDateTime.now());
        assertThatThrownBy(() -> service.send(PROJECT_ID, "xin chào", AN)).isInstanceOf(BadRequestException.class);
    }

    // ─── Sửa / xoá ───

    @Test
    void update_onlyTheSenderWithEditPermission() {
        ProjectChatMessage m = message(AN, "cũ", LocalDateTime.now());
        when(messageRepository.findById(m.getId())).thenReturn(Optional.of(m));

        assertThatThrownBy(() -> service.update(PROJECT_ID, m.getId(), "mới", BINH)).isInstanceOf(AccessDeniedException.class);

        when(projectAccessService.hasProjectPermission(PROJECT_ID, PermissionKey.COMMENT_EDIT_OWN)).thenReturn(false);
        assertThatThrownBy(() -> service.update(PROJECT_ID, m.getId(), "mới", AN)).isInstanceOf(AccessDeniedException.class);

        when(projectAccessService.hasProjectPermission(PROJECT_ID, PermissionKey.COMMENT_EDIT_OWN)).thenReturn(true);
        when(recipientResolver.onlyMembers(any(), anySet())).thenReturn(Set.of());
        ChatMessageResponse res = service.update(PROJECT_ID, m.getId(), "mới", AN);
        assertThat(res.getBody()).isEqualTo("mới");
        assertThat(res.isEdited()).isTrue();
        verify(realtime).chatChanged(eq(PROJECT_ID), eq("UPDATED"), eq(m.getId()), eq(AN));
    }

    @Test
    void update_notifiesOnlyNewlyMentionedPeople() {
        ProjectChatMessage m = message(AN, "@[Bình](" + BINH + ") nhé", LocalDateTime.now());
        when(messageRepository.findById(m.getId())).thenReturn(Optional.of(m));
        when(projectAccessService.hasProjectPermission(PROJECT_ID, PermissionKey.COMMENT_EDIT_OWN)).thenReturn(true);
        when(recipientResolver.onlyMembers(any(), anySet())).thenReturn(Set.of(BINH, CHI));

        service.update(PROJECT_ID, m.getId(), "@[Bình](" + BINH + ") và @[Chi](" + CHI + ") nhé", AN);

        ArgumentCaptor<Set<UUID>> added = ArgumentCaptor.forClass(Set.class);
        verify(chatNotifier).mentioned(any(), any(), added.capture(), eq(AN));
        assertThat(added.getValue()).containsExactly(CHI);
    }

    @Test
    void delete_ownerOrModeratorOnly_andSoftDeletes() {
        ProjectChatMessage m = message(AN, "xóa tôi", LocalDateTime.now());
        when(messageRepository.findById(m.getId())).thenReturn(Optional.of(m));

        // Người khác không có COMMENT_DELETE_ALL
        assertThatThrownBy(() -> service.delete(PROJECT_ID, m.getId(), BINH)).isInstanceOf(AccessDeniedException.class);
        assertThat(m.getDeletedAt()).isNull();

        // Quản trị có COMMENT_DELETE_ALL được xoá tin của người khác
        when(projectAccessService.hasProjectPermission(PROJECT_ID, PermissionKey.COMMENT_DELETE_ALL)).thenReturn(true);
        service.delete(PROJECT_ID, m.getId(), BINH);
        assertThat(m.getDeletedAt()).isNotNull();
        verify(realtime).chatChanged(eq(PROJECT_ID), eq("DELETED"), eq(m.getId()), eq(BINH));
    }

    @Test
    void get_returnsLiveMessageAndHidesDeletedOnes() {
        ProjectChatMessage live = message(AN, "còn", LocalDateTime.now());
        ProjectChatMessage gone = message(AN, "đã xóa", LocalDateTime.now());
        gone.setDeletedAt(LocalDateTime.now());
        when(messageRepository.findById(live.getId())).thenReturn(Optional.of(live));
        when(messageRepository.findById(gone.getId())).thenReturn(Optional.of(gone));

        assertThat(service.get(PROJECT_ID, live.getId()).getBody()).isEqualTo("còn");
        assertThatThrownBy(() -> service.get(PROJECT_ID, gone.getId())).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void messageOfAnotherProjectIsRejected() {
        ProjectChatMessage m = message(AN, "x", LocalDateTime.now());
        m.setProjectId(UUID.randomUUID());
        when(messageRepository.findById(m.getId())).thenReturn(Optional.of(m));
        assertThatThrownBy(() -> service.delete(PROJECT_ID, m.getId(), AN)).isInstanceOf(BadRequestException.class);
    }

    // ─── Đọc ───

    @Test
    void list_returnsOldestFirstAndReportsHasMore() {
        LocalDateTime t = LocalDateTime.of(2026, 12, 22, 10, 0);
        // Truy vấn trả mới → cũ; limit 2 nên lấy 3 dòng để biết còn tin cũ hơn
        List<ProjectChatMessage> newestFirst = new ArrayList<>(List.of(
                message(AN, "ba", t.plusMinutes(2)), message(BINH, "hai", t.plusMinutes(1)), message(AN, "một", t)));
        when(messageRepository.findLatest(eq(PROJECT_ID), any(Pageable.class))).thenReturn(newestFirst);

        ChatPageResponse page = service.list(PROJECT_ID, null, null, 2);

        assertThat(page.isHasMore()).isTrue();
        assertThat(page.getMessages()).extracting(ChatMessageResponse::getBody).containsExactly("hai", "ba");
    }

    @Test
    void list_afterCursorReturnsAscendingWithoutReversing() {
        LocalDateTime t = LocalDateTime.of(2026, 12, 22, 10, 0);
        when(messageRepository.findAfter(eq(PROJECT_ID), eq(t), any(Pageable.class))).thenReturn(List.of(
                message(AN, "một", t.plusSeconds(1)), message(BINH, "hai", t.plusSeconds(2))));

        ChatPageResponse page = service.list(PROJECT_ID, null, t, 50);

        assertThat(page.isHasMore()).isFalse();
        assertThat(page.getMessages()).extracting(ChatMessageResponse::getBody).containsExactly("một", "hai");
    }

    @Test
    void unreadCount_countsEverythingWhenNeverRead_andUsesTheMarkOtherwise() {
        when(messageRepository.countUnread(eq(PROJECT_ID), eq(AN), any())).thenReturn(7L);
        assertThat(service.unreadCount(PROJECT_ID, AN)).isEqualTo(7);

        LocalDateTime mark = LocalDateTime.of(2026, 12, 22, 9, 0);
        when(readRepository.findById(new ProjectChatRead.Key(PROJECT_ID, BINH)))
                .thenReturn(Optional.of(ProjectChatRead.builder().projectId(PROJECT_ID).userId(BINH).lastReadAt(mark).build()));
        when(messageRepository.countUnread(PROJECT_ID, BINH, mark)).thenReturn(2L);
        assertThat(service.unreadCount(PROJECT_ID, BINH)).isEqualTo(2);
    }

    @Test
    void markRead_neverMovesTheMarkBackwards() {
        LocalDateTime future = LocalDateTime.now().plusDays(1);
        ProjectChatRead row = ProjectChatRead.builder().projectId(PROJECT_ID).userId(AN).lastReadAt(future).build();
        when(readRepository.findById(new ProjectChatRead.Key(PROJECT_ID, AN))).thenReturn(Optional.of(row));

        service.markRead(PROJECT_ID, AN);

        assertThat(row.getLastReadAt()).isEqualTo(future);
    }
}
