package com.datn.aiservice.agent.tool;

import java.util.Map;

/**
 * Kết quả một tool. {@code content} là text/JSON gửi lại cho model;
 * {@code notice} (tùy chọn) là câu hiện cho người dùng (vd. "Đã ghi nhớ: …");
 * {@code clientData} (tùy chọn) là dữ liệu gửi thẳng cho giao diện (vd. id dự án vừa tạo để mở).
 */
public record ToolResult(String content, boolean error, String notice, Map<String, Object> clientData) {

    public ToolResult(String content, boolean error, String notice) {
        this(content, error, notice, null);
    }

    public static ToolResult ok(String content) {
        return new ToolResult(content, false, null);
    }

    public static ToolResult ok(String content, String notice) {
        return new ToolResult(content, false, notice);
    }

    public static ToolResult error(String message) {
        return new ToolResult(message, true, null);
    }

    public ToolResult withClientData(Map<String, Object> data) {
        return new ToolResult(content, error, notice, data);
    }

    public ToolResult truncated(int max) {
        if (content == null || content.length() <= max) return this;
        int cut = content.length() - max;
        return new ToolResult(content.substring(0, max) + "\n[đã cắt bớt " + cut + " ký tự]", error, notice, clientData);
    }
}
