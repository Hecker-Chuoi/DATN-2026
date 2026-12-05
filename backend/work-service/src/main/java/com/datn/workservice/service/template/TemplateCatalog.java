package com.datn.workservice.service.template;

import com.datn.workservice.enums.TemplateCategory;
import com.datn.workservice.enums.WorkItemPriority;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Objects;

/**
 * Dữ liệu các mẫu dự án đa ngành. Mô tả từng mẫu: docs/templates_list.
 * Ngày là số ngày tính từ ngày bắt đầu dự án; component / label / sprint là chỉ số trong danh sách của mẫu.
 */
final class TemplateCatalog {

    private static final String RESOURCE = "/templates/default-templates.json";

    record Template(String key, String name, TemplateCategory category, boolean scrum, int days, String description,
                    List<String> statuses, List<String> transitions, List<String> components, List<String> labels,
                    List<SprintSpec> sprints, List<Epic> epics) {}

    record SprintSpec(String name, String goal, int start, int end) {}

    record Epic(String title, String description, int component, int start, int end, List<Task> tasks) {}

    record Task(String title, String description, WorkItemPriority priority, int points, int hours,
                int component, int label, int start, int end, Integer sprint, List<Subtask> subtasks) {}

    record Subtask(String title, String description, int hours, int start, int end) {}

    private TemplateCatalog() {
    }

    static List<Template> load() {
        try (InputStream in = Objects.requireNonNull(TemplateCatalog.class.getResourceAsStream(RESOURCE), RESOURCE)) {
            return new ObjectMapper().readValue(in, new TypeReference<List<Template>>() {});
        } catch (IOException e) {
            throw new UncheckedIOException("Không đọc được " + RESOURCE, e);
        }
    }
}
