package com.datn.workservice.repository;

import com.datn.workservice.entity.ProjectChatRead;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProjectChatReadRepository extends JpaRepository<ProjectChatRead, ProjectChatRead.Key> {
}
