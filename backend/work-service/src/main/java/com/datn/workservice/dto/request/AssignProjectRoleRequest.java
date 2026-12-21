package com.datn.workservice.dto.request;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

/**
 * Mời / thêm một người vào dự án. Cung cấp {@code userId} (người đã có tài khoản) HOẶC {@code email}
 * (người có thể chưa có tài khoản: được mời đăng ký rồi tham gia).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssignProjectRoleRequest {

    private UUID userId;

    /** Email người được mời; dùng khi không có userId. */
    private String email;

    @NotNull(message = "Role ID is required")
    private UUID roleId;

    @JsonIgnore
    @AssertTrue(message = "Cần cung cấp userId hoặc email của người được mời")
    public boolean isInviteeProvided() {
        return userId != null || (email != null && !email.isBlank());
    }
}
