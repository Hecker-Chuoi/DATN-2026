package com.datn.aiservice.agent.tool.remote;

import com.datn.aiservice.agent.tool.AgentTool;
import com.datn.aiservice.agent.tool.ToolContext;
import com.datn.aiservice.agent.tool.ToolKind;
import com.datn.aiservice.agent.tool.ToolResult;
import com.datn.aiservice.config.AgentProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class RemoteAgentToolTest {

    private final ObjectMapper mapper = new ObjectMapper();
    private final UUID workspaceId = UUID.randomUUID();

    private ToolContext ctx(UUID ws, UUID project) {
        return new ToolContext("user-sub", ws, project, null, UUID.randomUUID(), ZoneId.of("Asia/Ho_Chi_Minh"));
    }

    private RemoteAgentTool workspaceTool(RestClient rest) {
        return new RemoteAgentTool("create_project_plan", ToolKind.WRITE, "create-project-plan",
                false, true, true, "mô tả", "Tạo dự án {name} ({key})",
                Map.of("type", "object", "properties", Map.of()), rest, "key", mapper);
    }

    @Test
    void workspaceToolNeedsWorkspaceButNotProject() {
        RemoteAgentTool tool = workspaceTool(RestClient.create());
        assertThat(tool.isAvailable(ctx(null, null))).isFalse();
        assertThat(tool.isAvailable(ctx(workspaceId, null))).isTrue();
        assertThat(tool.summarize(Map.of("name", "Tiệm mì", "key", "MI"))).isEqualTo("Tạo dự án Tiệm mì (MI)");
    }

    @Test
    void projectToolStillNeedsProject() {
        RemoteAgentTool tool = new RemoteAgentTool("search_work_items", ToolKind.READ, "search-work-items",
                true, "mô tả", null, Map.of(), RestClient.create(), "key", mapper);
        assertThat(tool.isAvailable(ctx(workspaceId, null))).isFalse();
        assertThat(tool.isAvailable(ctx(workspaceId, UUID.randomUUID()))).isTrue();
    }

    @Test
    void sendsWorkspaceIdAndExposesResultToClient() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://work");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://work/internal/ai-tools/create-project-plan"))
                .andExpect(header("X-User-Id", "user-sub"))
                .andExpect(jsonPath("$.workspaceId").value(workspaceId.toString()))
                .andExpect(jsonPath("$.name").value("Tiệm mì"))
                .andRespond(withSuccess("{\"success\":true,\"data\":{\"projectId\":\"p1\",\"key\":\"MI\"}}",
                        MediaType.APPLICATION_JSON));

        ToolResult r = workspaceTool(builder.build()).execute(Map.of("name", "Tiệm mì"), ctx(workspaceId, null));

        server.verify();
        assertThat(r.error()).isFalse();
        assertThat(r.clientData()).containsEntry("projectId", "p1").containsEntry("key", "MI");
    }

    @Test
    void loaderReadsCreateProjectPlanFromYaml() {
        AgentProperties props = mock(AgentProperties.class);
        when(props.toolsApiKey()).thenReturn("key");
        when(props.workServiceUrl()).thenReturn("http://localhost:1");

        List<AgentTool> tools = new RemoteToolLoader(props, mapper).load();

        AgentTool plan = tools.stream().filter(t -> t.name().equals("create_project_plan")).findFirst().orElseThrow();
        assertThat(plan.kind()).isEqualTo(ToolKind.WRITE);
        assertThat(plan.isAvailable(ctx(null, null))).isFalse();
        assertThat(plan.isAvailable(ctx(workspaceId, null))).isTrue();
        assertThat(plan.parameters()).extractingByKey("required").asInstanceOf(org.assertj.core.api.InstanceOfAssertFactories.LIST).contains("name", "key", "epics");
    }

    @Test
    void loaderReadsCreateWorkPlanFromYaml() {
        AgentProperties props = mock(AgentProperties.class);
        when(props.toolsApiKey()).thenReturn("key");
        when(props.workServiceUrl()).thenReturn("http://localhost:1");

        List<AgentTool> tools = new RemoteToolLoader(props, mapper).load();

        AgentTool plan = tools.stream().filter(t -> t.name().equals("create_work_plan")).findFirst().orElseThrow();
        assertThat(plan.kind()).isEqualTo(ToolKind.WRITE);
        assertThat(plan.isAvailable(ctx(workspaceId, null))).as("cần mở dự án").isFalse();
        assertThat(plan.isAvailable(ctx(workspaceId, UUID.randomUUID()))).isTrue();
        assertThat(plan.parameters()).extractingByKey("required").asInstanceOf(org.assertj.core.api.InstanceOfAssertFactories.LIST).containsExactly("epics");
        assertThat(plan.summarize(Map.of("epics", List.of()))).isEqualTo("Thêm kế hoạch vào dự án đang mở");
    }
}
