package com.datn.workservice.service.template;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Collection;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/**
 * Cache Redis cho thư viện mẫu và xem trước mẫu.
 * <p>
 * Dựng một thẻ mẫu phải nạp cả blueprint (hàng chục truy vấn) nên danh sách mẫu rất chậm nếu tính lại mỗi lần
 * mở modal "Tạo dự án mới". Kết quả chỉ phụ thuộc dữ liệu mẫu, không phụ thuộc người gọi, nên dùng chung được.
 * Quyền xem mẫu vẫn kiểm ở service, trước khi đọc cache.
 * <p>
 * <b>Vô hiệu hoá:</b> mọi khoá chứa số phiên bản {@code work:tpl:version}; {@link #evictAll()} chỉ cần tăng số
 * này (O(1), không phải quét khoá), khoá cũ tự hết hạn theo TTL.
 * <b>Fail-open:</b> Redis lỗi thì bỏ qua cache và đọc thẳng từ CSDL, không làm hỏng request.
 * <p>
 * Dùng JSON thường thay vì serializer có {@code activateDefaultTyping} của {@code cacheManager}, vì kiểu mặc định
 * đọc lại không được các {@code List} bất biến ({@code Stream.toList()}) trong DTO.
 */
@Slf4j
@Component
public class TemplateCache {

    /** Mẫu đổi nội dung bên trong (trạng thái, việc...) không qua các điểm xoá cache thì sau tối đa chừng này sẽ tươi lại. */
    static final Duration TTL = Duration.ofMinutes(10);
    private static final String PREFIX = "work:tpl:";
    private static final String VERSION_KEY = PREFIX + "version";

    private final StringRedisTemplate redis;
    private final ObjectMapper mapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);

    public TemplateCache(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** Khoá cho danh sách mẫu: {@code workspaceIds == null} là Global ADMIN xem mọi mẫu. */
    public static String listKey(Collection<UUID> workspaceIds, Object category, String search) {
        String scope = workspaceIds == null ? "ALL"
                : workspaceIds.stream().map(UUID::toString).sorted().collect(Collectors.joining(","));
        String q = search == null ? "" : search.trim().toLowerCase();
        String raw = scope + "|" + (category == null ? "" : category) + "|" + q;
        return "list:" + UUID.nameUUIDFromBytes(raw.getBytes(StandardCharsets.UTF_8));
    }

    public static String previewKey(UUID templateId) {
        return "preview:" + templateId;
    }

    /**
     * Trả giá trị trong cache, chưa có thì gọi {@code loader} rồi lưu nếu {@code cacheable} cho phép
     * (vd. không lưu danh sách rỗng để lần sau còn có cơ hội seed mẫu).
     */
    public <T> T getOrLoad(String key, TypeReference<T> type, Supplier<T> loader, Predicate<T> cacheable) {
        String redisKey = null;
        try {
            redisKey = PREFIX + currentVersion() + ":" + key;
            String json = redis.opsForValue().get(redisKey);
            if (json != null) {
                return mapper.readValue(json, type);
            }
        } catch (Exception e) {
            log.warn("Đọc cache mẫu lỗi (key={}), đọc từ CSDL: {}", key, e.getMessage());
        }

        T value = loader.get();

        if (redisKey != null && value != null && cacheable.test(value)) {
            try {
                redis.opsForValue().set(redisKey, mapper.writeValueAsString(value), TTL);
            } catch (Exception e) {
                log.warn("Ghi cache mẫu lỗi (key={}), bỏ qua: {}", key, e.getMessage());
            }
        }
        return value;
    }

    /**
     * Xoá toàn bộ cache mẫu <b>sau khi transaction hiện tại commit</b> (xoá trước commit thì request khác có thể
     * nạp lại dữ liệu cũ vào cache). Không có transaction thì xoá ngay.
     */
    public void evictAll() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    bumpVersion();
                }
            });
        } else {
            bumpVersion();
        }
    }

    private String currentVersion() {
        String v = redis.opsForValue().get(VERSION_KEY);
        return v == null ? "0" : v;
    }

    private void bumpVersion() {
        try {
            redis.opsForValue().increment(VERSION_KEY);
        } catch (Exception e) {
            log.warn("Xoá cache mẫu lỗi, cache sẽ tự hết hạn sau {}: {}", TTL, e.getMessage());
        }
    }
}
