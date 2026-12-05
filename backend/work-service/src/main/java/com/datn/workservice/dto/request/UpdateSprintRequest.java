package com.datn.workservice.dto.request;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** Moi truong deu tuy chon; null nghia la giu nguyen gia tri cu. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateSprintRequest {

    @Size(max = 255, message = "Tên giai đoạn tối đa 255 ký tự")
    private String name;

    private String goal;

    private LocalDateTime startDate;

    private LocalDateTime endDate;
}
