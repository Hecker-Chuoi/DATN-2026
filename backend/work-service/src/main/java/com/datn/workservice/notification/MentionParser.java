package com.datn.workservice.notification;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Nhắc tên trong bình luận: ô soạn bình luận chèn {@code @[Tên hiển thị](keycloak-sub)}.
 * Hiển thị trên giao diện là "@Tên hiển thị"; server lấy sub để gửi thông báo D1.
 */
public final class MentionParser {

    private static final Pattern MENTION = Pattern.compile("@\\[([^\\[\\]\\n]{1,100})]\\(([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\\)");

    /** Thẻ nhắc công việc trong phòng trao đổi: {@code #[MÃ-CÔNG-VIỆC](id)}. */
    private static final Pattern ITEM_REF = Pattern.compile("#\\[([^\\[\\]\\n]{1,60})]\\(([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\\)");

    private MentionParser() {
    }

    /** Các người được nhắc, theo thứ tự xuất hiện, không trùng. */
    public static Set<UUID> mentionedUserIds(String body) {
        Set<UUID> ids = new LinkedHashSet<>();
        if (body == null || body.isBlank()) return ids;
        Matcher m = MENTION.matcher(body);
        while (m.find()) {
            try {
                ids.add(UUID.fromString(m.group(2)));
            } catch (IllegalArgumentException ignored) {
                // bỏ qua id hỏng
            }
        }
        return ids;
    }

    /** Các công việc được nhắc bằng "#[MÃ](id)", theo thứ tự xuất hiện, không trùng. */
    public static Set<UUID> itemRefIds(String body) {
        Set<UUID> ids = new LinkedHashSet<>();
        if (body == null || body.isBlank()) return ids;
        Matcher m = ITEM_REF.matcher(body);
        while (m.find()) {
            try {
                ids.add(UUID.fromString(m.group(2)));
            } catch (IllegalArgumentException ignored) {
                // bỏ qua id hỏng
            }
        }
        return ids;
    }

    /**
     * Giữ lại thẻ nhắc hợp lệ, thẻ còn lại hạ thành chữ thường ("@[An](id)" → "@An", "#[MOC-2](id)" → "#MOC-2").
     * Dùng khi gửi tin: chỉ thành viên dự án / công việc của chính dự án mới được thành thẻ.
     */
    public static String keepOnly(String body, Set<UUID> allowedUsers, Set<UUID> allowedItems) {
        if (body == null) return "";
        String withUsers = MENTION.matcher(body).replaceAll(r -> {
            UUID id = parseUuid(r.group(2));
            return id != null && allowedUsers.contains(id)
                    ? Matcher.quoteReplacement(r.group())
                    : Matcher.quoteReplacement("@" + r.group(1));
        });
        return ITEM_REF.matcher(withUsers).replaceAll(r -> {
            UUID id = parseUuid(r.group(2));
            return id != null && allowedItems.contains(id)
                    ? Matcher.quoteReplacement(r.group())
                    : Matcher.quoteReplacement("#" + r.group(1));
        });
    }

    private static UUID parseUuid(String s) {
        try {
            return UUID.fromString(s);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** Văn bản thuần để trích dẫn trong thông báo: "@[An](uuid)" → "@An", "#[MOC-2](uuid)" → "#MOC-2". */
    public static String plainText(String body) {
        if (body == null) return "";
        String text = MENTION.matcher(body).replaceAll(r -> Matcher.quoteReplacement("@" + r.group(1)));
        return ITEM_REF.matcher(text).replaceAll(r -> Matcher.quoteReplacement("#" + r.group(1)));
    }
}
