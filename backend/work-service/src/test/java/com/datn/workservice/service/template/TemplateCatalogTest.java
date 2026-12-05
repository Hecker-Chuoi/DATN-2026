package com.datn.workservice.service.template;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class TemplateCatalogTest {

    private final List<TemplateCatalog.Template> templates = TemplateCatalog.load();

    @Test
    void coDu17MauVoiMaHopLeKhongTrung() {
        assertThat(templates).hasSize(17);
        assertThat(templates).extracting(TemplateCatalog.Template::key).doesNotHaveDuplicates()
                .allMatch(k -> k.matches("TPL[A-Z]{1,7}"))
                .doesNotContain(TemplateDataSeeder.KEY_FNB, TemplateDataSeeder.KEY_WEB, TemplateDataSeeder.KEY_AGRI);
    }

    @Test
    void thamChieuVaNgayThangTrongMauNhatQuan() {
        for (TemplateCatalog.Template t : templates) {
            assertThat(t.statuses()).as(t.key()).hasSize(4).doesNotHaveDuplicates();
            assertThat(t.transitions()).as(t.key()).hasSize(4);
            assertThat(t.sprints()).as(t.key()).hasSize(t.scrum() ? 3 : 0);
            for (TemplateCatalog.Epic epic : t.epics()) {
                assertThat(epic.component()).isBetween(0, t.components().size() - 1);
                for (TemplateCatalog.Task task : epic.tasks()) {
                    assertThat(task.component()).as(task.title()).isBetween(0, t.components().size() - 1);
                    assertThat(task.label()).as(task.title()).isBetween(0, t.labels().size() - 1);
                    assertThat(task.start()).as(task.title()).isBetween(epic.start(), task.end());
                    assertThat(task.end()).as(task.title()).isLessThanOrEqualTo(Math.min(epic.end(), t.days()));
                    if (t.scrum()) {
                        assertThat(task.sprint()).as(task.title()).isBetween(0, 2);
                    } else {
                        assertThat(task.sprint()).as(task.title()).isNull();
                    }
                    assertThat(task.subtasks()).allSatisfy(s -> {
                        assertThat(s.start()).isBetween(task.start(), s.end());
                        assertThat(s.end()).isLessThanOrEqualTo(task.end());
                    });
                }
            }
        }
    }
}
