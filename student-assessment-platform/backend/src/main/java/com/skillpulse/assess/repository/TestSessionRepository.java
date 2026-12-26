package com.skillpulse.assess.repository;

import com.skillpulse.assess.entity.SessionStatus;
import com.skillpulse.assess.entity.TestSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TestSessionRepository extends JpaRepository<TestSession, Long> {
    Optional<TestSession> findByJoinCodeIgnoreCase(String joinCode);
    boolean existsByJoinCodeIgnoreCase(String joinCode);
    List<TestSession> findByStatus(SessionStatus status);
    List<TestSession> findByDepartmentSlug(String slug);
    List<TestSession> findAllByOrderByStartedAtDesc();
}
