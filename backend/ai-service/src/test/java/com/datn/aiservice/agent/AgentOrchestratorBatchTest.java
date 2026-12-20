package com.datn.aiservice.agent;

import com.datn.aiservice.agent.llm.ClaudeLlmClient;
import com.datn.aiservice.agent.llm.LlmTurn;
import com.datn.aiservice.agent.llm.MessageJson;
import com.datn.aiservice.agent.prompt.SystemPromptBuilder;
import com.datn.aiservice.agent.store.ConversationStore;
import com.datn.aiservice.agent.store.ConversationSummarizer;
import com.datn.aiservice.agent.store.HistoryWindow;
import com.datn.aiservice.agent.tool.AgentTool;
import com.datn.aiservice.agent.tool.ToolContext;
import com.datn.aiservice.agent.tool.ToolKind;
import com.datn.aiservice.agent.tool.ToolRegistry;
import com.datn.aiservice.agent.tool.ToolResult;
import com.datn.aiservice.config.AgentProperties;
import com.datn.aiservice.dto.InteractionAnswerRequest;
import com.datn.aiservice.entity.AiConversation;
import com.datn.aiservice.entity.AiMessage;
import com.datn.aiservice.entity.AiPendingInteraction;
import com.datn.aiservice.enums.InteractionStatus;
import com.datn.aiservice.enums.InteractionType;
import com.datn.aiservice.enums.MessageRole;
import com.datn.aiservice.repository.AiPendingInteractionRepository;
import com.datn.aiservice.service.QuotaService;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ExecutorService;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** "Duyệt tất cả": mọi thẻ ghi cùng lượt được xử lý lần lượt, vòng lặp Claude chỉ chạy lại đúng một lần. */
class AgentOrchestratorBatchTest {

    private static final ObjectMapper MAPPER = MessageJson.mapper();

    private final UUID convId = UUID.randomUUID();
    private final UUID messageId = UUID.randomUUID();
    private final ToolContext ctx = new ToolContext("user-1", UUID.randomUUID(), UUID.randomUUID(), null, convId,
            ZoneId.of("Asia/Ho_Chi_Minh"));

    private ToolRegistry registry;
    private ClaudeLlmClient llm;
    private ConversationStore store;
    private ConversationSummarizer summarizer;
    private QuotaService quota;
    private AiPendingInteractionRepository pendingRepo;
    private AgentOrchestrator orchestrator;
    private RecordingSink sink;

    /** Thứ tự các lần chạy tool, dạng "tên:summary". */
    private final List<String> executed = new ArrayList<>();
    private final List<AiPendingInteraction> rows = new ArrayList<>();

    @BeforeEach
    void setUp() {
        registry = mock(ToolRegistry.class);
        llm = mock(ClaudeLlmClient.class);
        store = mock(ConversationStore.class);
        summarizer = mock(ConversationSummarizer.class);
        quota = mock(QuotaService.class);
        pendingRepo = mock(AiPendingInteractionRepository.class);
        SystemPromptBuilder promptBuilder = mock(SystemPromptBuilder.class);
        AgentProperties props = new AgentProperties(null, null, null, null, 0, 8, 0, 1_000_000, 0, 0, false, null, null);
        orchestrator = new AgentOrchestrator(registry, llm, promptBuilder, store, new HistoryWindow(props), summarizer,
                quota, pendingRepo, props, MAPPER, mock(ExecutorService.class));
        sink = new RecordingSink();

        when(registry.availableFor(any())).thenReturn(List.of());
        when(registry.find("create_work_item")).thenReturn(Optional.of(new FakeTool("create_work_item", false)));
        when(registry.find("broken_tool")).thenReturn(Optional.of(new FakeTool("broken_tool", true)));
        when(pendingRepo.findByConversationIdAndStatus(convId, InteractionStatus.PENDING))
                .thenAnswer(inv -> rows.stream().filter(r -> r.getStatus() == InteractionStatus.PENDING).toList());
        when(pendingRepo.findByMessageIdOrderByCallIndexAsc(messageId))
                .thenAnswer(inv -> rows.stream()
                        .sorted(java.util.Comparator.comparingInt(AiPendingInteraction::getCallIndex)).toList());
        when(store.getOwned(convId, "user-1")).thenReturn(AiConversation.builder().id(convId).build());
        when(store.messages(convId)).thenReturn(List.of(AiMessage.builder().id(UUID.randomUUID()).conversationId(convId)
                .seq(1).role(MessageRole.USER).content(MessageJson.user(List.of(MessageJson.text("lập kế hoạch"))).toString())
                .build()));
        when(store.append(eq(convId), eq(MessageRole.MODEL), any(), any(), any()))
                .thenReturn(AiMessage.builder().id(UUID.randomUUID()).build());
        when(quota.tryConsume("user-1")).thenReturn(true);
        when(llm.generate(any(), any(), any(), any())).thenReturn(new LlmTurn(
                MessageJson.assistant(List.of(MessageJson.text("Đã xong"))), "Đã xong", List.of(),
                LlmTurn.Usage.EMPTY, "model", "end_turn"));
    }

    private AiPendingInteraction write(int callIndex, String tool, String summary) {
        return add(callIndex, tool, InteractionType.APPROVE_ACTION,
                "{\"summary\":\"" + summary + "\",\"args\":{\"summary\":\"" + summary + "\"}}");
    }

    private AiPendingInteraction add(int callIndex, String tool, InteractionType type, String payload) {
        AiPendingInteraction p = AiPendingInteraction.builder().id(UUID.randomUUID()).conversationId(convId)
                .messageId(messageId).callId("toolu_" + callIndex).callIndex(callIndex).toolName(tool)
                .type(type).status(InteractionStatus.PENDING).payload(payload).build();
        rows.add(p);
        return p;
    }

    private static InteractionAnswerRequest approve(boolean approved) {
        return new InteractionAnswerRequest(null, null, approved, null, null);
    }

    private List<ObjectNode> appendedUserBlocks() {
        ArgumentCaptor<ObjectNode> content = ArgumentCaptor.forClass(ObjectNode.class);
        verify(store, atLeastOnce()).append(eq(convId), eq(MessageRole.USER), content.capture(), any(), any());
        return MessageJson.blocks(content.getAllValues().get(content.getAllValues().size() - 1));
    }

    @Test
    @DisplayName("Duyệt tất cả: chạy lần lượt theo callIndex, gửi đủ tool_result trong một tin, gọi Claude đúng một lần")
    void approveAllRunsInCallOrderAndLoopsOnce() {
        write(2, "create_work_item", "C");
        write(0, "create_work_item", "A");
        write(1, "create_work_item", "B");

        orchestrator.resumeAll(ctx, approve(true), sink);

        assertThat(executed).containsExactly("create_work_item:A", "create_work_item:B", "create_work_item:C");
        assertThat(rows).allSatisfy(r -> assertThat(r.getStatus()).isEqualTo(InteractionStatus.APPROVED));
        List<ObjectNode> blocks = appendedUserBlocks();
        assertThat(blocks).hasSize(3).allSatisfy(b -> assertThat(MessageJson.type(b)).isEqualTo("tool_result"));
        assertThat(blocks.stream().map(b -> b.get("tool_use_id").asText()))
                .containsExactly("toolu_0", "toolu_1", "toolu_2");
        verify(llm, times(1)).generate(any(), any(), any(), any());
        assertThat(sink.done).containsExactly("COMPLETED");
        assertThat(sink.errors).isEmpty();
    }

    @Test
    @DisplayName("Bỏ qua tất cả: không chạy tool nào nhưng vẫn gửi đủ tool_result cho model")
    void rejectAllRunsNothingButAnswersModel() {
        write(0, "create_work_item", "A");
        write(1, "create_work_item", "B");

        orchestrator.resumeAll(ctx, approve(false), sink);

        assertThat(executed).isEmpty();
        assertThat(rows).allSatisfy(r -> assertThat(r.getStatus()).isEqualTo(InteractionStatus.REJECTED));
        assertThat(appendedUserBlocks()).hasSize(2);
        verify(llm, times(1)).generate(any(), any(), any(), any());
        assertThat(sink.done).containsExactly("COMPLETED");
    }

    @Test
    @DisplayName("Một thao tác lỗi không chặn các thao tác sau; lỗi được báo cho model")
    void failingToolDoesNotStopTheRest() {
        write(0, "create_work_item", "A");
        write(1, "broken_tool", "B");
        write(2, "create_work_item", "C");

        orchestrator.resumeAll(ctx, approve(true), sink);

        assertThat(executed).containsExactly("create_work_item:A", "broken_tool:B", "create_work_item:C");
        List<ObjectNode> blocks = appendedUserBlocks();
        assertThat(blocks).hasSize(3);
        assertThat(blocks.get(1).path("is_error").asBoolean()).isTrue();
        assertThat(blocks.get(0).path("is_error").asBoolean()).isFalse();
        assertThat(sink.finished).containsExactly("create_work_item:true", "broken_tool:false", "create_work_item:true");
        verify(llm, times(1)).generate(any(), any(), any(), any());
    }

    @Test
    @DisplayName("editedInput không được áp cho tất cả thẻ: mỗi thẻ chạy với đúng args của nó")
    void editedInputIsIgnoredInBatch() {
        write(0, "create_work_item", "A");
        write(1, "create_work_item", "B");

        orchestrator.resumeAll(ctx, new InteractionAnswerRequest(null, null, true, Map.of("summary", "SỬA"), null), sink);

        assertThat(executed).containsExactly("create_work_item:A", "create_work_item:B");
    }

    @Test
    @DisplayName("Không có thẻ ghi nào đang chờ → báo lỗi, không gọi Claude")
    void nothingPendingIsAnError() {
        orchestrator.resumeAll(ctx, approve(true), sink);

        assertThat(sink.errors).containsExactly("Không có thao tác nào đang chờ duyệt");
        verifyNoInteractions(llm);
        verify(store, never()).append(eq(convId), eq(MessageRole.USER), any(), any(), any());
    }

    @Test
    @DisplayName("Câu hỏi ask_user cùng lượt không bị duyệt hộ: dừng ở WAITING_INPUT, chưa gọi Claude")
    void askUserIsLeftPending() {
        write(0, "create_work_item", "A");
        AiPendingInteraction ask = add(1, "ask_user", InteractionType.ASK_USER, "{\"question\":\"Hỏi gì?\"}");

        orchestrator.resumeAll(ctx, approve(true), sink);

        assertThat(executed).containsExactly("create_work_item:A");
        assertThat(ask.getStatus()).isEqualTo(InteractionStatus.PENDING);
        assertThat(sink.done).containsExactly("WAITING_INPUT");
        verifyNoInteractions(llm);
        verify(store, never()).append(eq(convId), eq(MessageRole.USER), any(), any(), any());
    }

    // ─── test doubles ──────────────────────────────────────────────────────────

    private final class FakeTool implements AgentTool {
        private final String name;
        private final boolean fails;

        FakeTool(String name, boolean fails) {
            this.name = name;
            this.fails = fails;
        }

        @Override public String name() { return name; }
        @Override public String description() { return "mô tả"; }
        @Override public Map<String, Object> parameters() { return Map.of("type", "object", "properties", Map.of()); }
        @Override public ToolKind kind() { return ToolKind.WRITE; }

        @Override
        public String summarize(Map<String, Object> args) {
            return String.valueOf(args.get("summary"));
        }

        @Override
        public ToolResult execute(Map<String, Object> args, ToolContext c) {
            executed.add(name + ":" + args.get("summary"));
            return fails ? ToolResult.error("lỗi giả lập") : ToolResult.ok("{\"created\":true}");
        }
    }

    private static final class RecordingSink implements AgentEventSink {
        final List<String> done = new ArrayList<>();
        final List<String> errors = new ArrayList<>();
        final List<String> finished = new ArrayList<>();

        @Override public void onTextDelta(String text) {}
        @Override public void onToolStarted(String id, String name, String summary) {}
        @Override public void onToolFinished(String id, String name, boolean ok) { finished.add(name + ":" + ok); }
        @Override public void onInteractionRequired(InteractionRequest request) {}
        @Override public void onNotice(String message) {}
        @Override public void onDone(String status) { done.add(status); }
        @Override public void onError(String message) { errors.add(message); }
        @Override public boolean isCancelled() { return false; }
    }
}
