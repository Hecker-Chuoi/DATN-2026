package com.datn.workservice.service.template;

import com.datn.workservice.dto.response.TemplateSummaryResponse;
import com.datn.workservice.enums.ProjectType;
import com.datn.workservice.enums.StatusCategory;
import com.datn.workservice.enums.TemplateCategory;
import com.fasterxml.jackson.core.type.TypeReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SuppressWarnings("unchecked")
class TemplateCacheTest {

    private static final TypeReference<List<TemplateSummaryResponse>> LIST_TYPE = new TypeReference<>() { };

    private final Map<String, String> store = new HashMap<>();
    private StringRedisTemplate redis;
    private ValueOperations<String, String> ops;
    private TemplateCache cache;

    @BeforeEach
    void setUp() {
        store.clear();
        redis = mock(StringRedisTemplate.class);
        ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        when(ops.get(anyString())).thenAnswer(inv -> store.get(inv.<String>getArgument(0)));
        org.mockito.Mockito.doAnswer(inv -> {
            store.put(inv.getArgument(0), inv.getArgument(1));
            return null;
        }).when(ops).set(anyString(), anyString(), any(Duration.class));
        when(ops.increment(anyString())).thenAnswer(inv -> {
            String k = inv.getArgument(0);
            long next = Long.parseLong(store.getOrDefault(k, "0")) + 1;
            store.put(k, String.valueOf(next));
            return next;
        });
        cache = new TemplateCache(redis);
    }

    private static List<TemplateSummaryResponse> sample() {
        return List.of(TemplateSummaryResponse.builder()
                .id(UUID.randomUUID())
                .workspaceId(UUID.randomUUID())
                .name("Tuyển dụng")
                .key("TPLHIRE")
                .projectType(ProjectType.SOFTWARE_KANBAN)
                .templateCategory(TemplateCategory.OTHER)
                .updatedAt(LocalDateTime.of(2026, 12, 22, 10, 30, 15))
                .statuses(List.of(TemplateSummaryResponse.StatusChip.builder()
                        .name("Xong").category(StatusCategory.DONE).colorHex("#00AA00").build()))
                .workItemCount(24)
                .timelineSpanDays(45L)
                .usageCount(3)
                .build());
    }

    @Test
    @DisplayName("Lần đầu gọi loader, lần sau trả từ cache và dữ liệu giống hệt (kể cả ngày giờ, enum, List lồng)")
    void missThenHit() {
        AtomicInteger loads = new AtomicInteger();
        List<TemplateSummaryResponse> data = sample();

        List<TemplateSummaryResponse> first = cache.getOrLoad("k", LIST_TYPE, () -> {
            loads.incrementAndGet();
            return data;
        }, l -> !l.isEmpty());
        List<TemplateSummaryResponse> second = cache.getOrLoad("k", LIST_TYPE, () -> {
            loads.incrementAndGet();
            return data;
        }, l -> !l.isEmpty());

        assertThat(loads).hasValue(1);
        assertThat(first).isEqualTo(data);
        assertThat(second).isEqualTo(data);
    }

    @Test
    @DisplayName("Danh sách rỗng không được lưu để lần sau còn cơ hội seed mẫu")
    void emptyIsNotCached() {
        AtomicInteger loads = new AtomicInteger();
        for (int i = 0; i < 2; i++) {
            cache.getOrLoad("k", LIST_TYPE, () -> {
                loads.incrementAndGet();
                return List.<TemplateSummaryResponse>of();
            }, l -> !l.isEmpty());
        }
        assertThat(loads).hasValue(2);
    }

    @Test
    @DisplayName("evictAll tăng phiên bản nên lần sau phải nạp lại")
    void evictAllForcesReload() {
        AtomicInteger loads = new AtomicInteger();
        cache.getOrLoad("k", LIST_TYPE, () -> {
            loads.incrementAndGet();
            return sample();
        }, l -> true);

        cache.evictAll();

        cache.getOrLoad("k", LIST_TYPE, () -> {
            loads.incrementAndGet();
            return sample();
        }, l -> true);
        assertThat(loads).hasValue(2);
    }

    @Test
    @DisplayName("Redis lỗi: bỏ qua cache và vẫn trả dữ liệu từ loader")
    void redisDownFailsOpen() {
        when(ops.get(anyString())).thenThrow(new RuntimeException("Redis down"));
        List<TemplateSummaryResponse> data = sample();

        List<TemplateSummaryResponse> result = cache.getOrLoad("k", LIST_TYPE, () -> data, l -> true);

        assertThat(result).isEqualTo(data);
    }

    @Test
    @DisplayName("Ghi Redis lỗi: vẫn trả dữ liệu, không ném ngoại lệ")
    void redisWriteFailureIsSwallowed() {
        org.mockito.Mockito.doThrow(new RuntimeException("Redis down"))
                .when(ops).set(anyString(), anyString(), any(Duration.class));
        List<TemplateSummaryResponse> data = sample();

        assertThat(cache.getOrLoad("k", LIST_TYPE, () -> data, l -> true)).isEqualTo(data);
    }

    @Test
    @DisplayName("Dữ liệu cache hỏng (JSON sai): nạp lại từ loader")
    void corruptEntryFallsBackToLoader() {
        cache.getOrLoad("k", LIST_TYPE, TemplateCacheTest::sample, l -> true);
        store.replaceAll((k, v) -> k.endsWith(":k") ? "{khong phai json" : v);

        List<TemplateSummaryResponse> data = sample();
        assertThat(cache.getOrLoad("k", LIST_TYPE, () -> data, l -> true)).isEqualTo(data);
    }

    @Test
    @DisplayName("Khoá danh sách không phụ thuộc thứ tự workspace, hoa thường hay khoảng trắng của từ khoá")
    void listKeyIsStable() {
        UUID a = UUID.randomUUID();
        UUID b = UUID.randomUUID();

        assertThat(TemplateCache.listKey(List.of(a, b), null, " Abc "))
                .isEqualTo(TemplateCache.listKey(List.of(b, a), null, "abc"));
        assertThat(TemplateCache.listKey(List.of(a), null, null))
                .isNotEqualTo(TemplateCache.listKey(List.of(a, b), null, null));
        assertThat(TemplateCache.listKey(null, null, null))
                .isNotEqualTo(TemplateCache.listKey(List.of(), null, null));
        assertThat(TemplateCache.listKey(List.of(a), TemplateCategory.OTHER, null))
                .isNotEqualTo(TemplateCache.listKey(List.of(a), null, null));
    }

    @Test
    @DisplayName("Giá trị được lưu kèm TTL")
    void storesWithTtl() {
        cache.getOrLoad("k", LIST_TYPE, TemplateCacheTest::sample, l -> true);
        verify(ops).set(anyString(), anyString(), eq(TemplateCache.TTL));
    }
}
