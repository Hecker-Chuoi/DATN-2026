package com.datn.workservice.service;

import com.datn.workservice.dto.response.MemberWorkloadResponse;

import java.util.UUID;

public interface MemberWorkloadService {

    /** Phân tích nguy cơ chậm tiến độ của từng thành viên trong dự án (tính tại thời điểm gọi). */
    MemberWorkloadResponse getMemberWorkload(UUID projectId);
}
