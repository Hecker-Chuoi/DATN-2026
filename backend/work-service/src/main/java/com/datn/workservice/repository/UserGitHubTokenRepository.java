package com.datn.workservice.repository;

import com.datn.workservice.entity.UserGitHubToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserGitHubTokenRepository extends JpaRepository<UserGitHubToken, UUID> {

    Optional<UserGitHubToken> findByUserId(UUID userId);

    Optional<UserGitHubToken> findFirstByGithubUserId(Long githubUserId);

    /** Mọi tài khoản DATN đã liên kết tài khoản GitHub này (thường 1; có thể nhiều nếu một người dùng chung GitHub để thử). */
    List<UserGitHubToken> findAllByGithubUserId(Long githubUserId);

    boolean existsByUserId(UUID userId);

    void deleteByUserId(UUID userId);
}
