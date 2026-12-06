package com.datn.workservice.service;

import com.datn.workservice.dto.response.ProjectProgressBriefResponse;
import com.datn.workservice.dto.response.ProjectProgressResponse;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ProjectProgressService {

    /** Tiến độ đầy đủ cho tab Tổng quan (4 truy vấn, không phụ thuộc số công việc). */
    ProjectProgressResponse getProgress(UUID projectId);

    /** Tóm tắt cho danh sách dự án; âm thầm bỏ các dự án người dùng không có PROJECT_VIEW (BR-PA02). */
    List<ProjectProgressBriefResponse> getBriefs(Collection<UUID> projectIds);
}
