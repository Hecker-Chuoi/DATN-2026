package com.datn.workspaceservice.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

/** Yêu cầu seed workspace cố định (dữ liệu kiểm thử) qua API nội bộ. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SeedWorkspaceRequest {

    @NotBlank
    private String name;

    @NotBlank
    private String slug;

    private String description;

    /** Keycloak sub của người tạo (audit). */
    @NotNull
    private UUID createdBy;

    @NotEmpty
    @Valid
    private List<Member> members;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Member {
        @NotNull
        private UUID userId;
        /** OWNER / ADMIN / MEMBER / GUEST */
        @NotBlank
        private String role;
    }
}
