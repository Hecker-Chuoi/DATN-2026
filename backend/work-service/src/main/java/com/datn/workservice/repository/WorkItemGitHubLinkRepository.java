package com.datn.workservice.repository;

import com.datn.workservice.entity.WorkItemGitHubLink;
import com.datn.workservice.enums.GitHubLinkType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkItemGitHubLinkRepository extends JpaRepository<WorkItemGitHubLink, UUID> {

    List<WorkItemGitHubLink> findByWorkItemIdOrderByCreatedAtDesc(UUID workItemId);

    Optional<WorkItemGitHubLink> findByWorkItemIdAndLinkTypeAndGithubNumber(UUID workItemId, GitHubLinkType linkType, Integer githubNumber);

    Optional<WorkItemGitHubLink> findByWorkItemIdAndLinkTypeAndGithubId(UUID workItemId, GitHubLinkType linkType, String githubId);

    List<WorkItemGitHubLink> findByLinkTypeAndGithubNumber(GitHubLinkType linkType, Integer githubNumber);

    /** Duy nhất nhờ chỉ mục uq_github_issue_link_per_project (V13) khi linkType = ISSUE. */
    Optional<WorkItemGitHubLink> findByProjectIdAndLinkTypeAndGithubNumber(UUID projectId, GitHubLinkType linkType, Integer githubNumber);

    void deleteByWorkItemId(UUID workItemId);

    /** Ngắt / đổi repo: số Issue, PR của repo cũ không được khớp nhầm sang repo mới. */
    void deleteByProjectId(UUID projectId);
}
