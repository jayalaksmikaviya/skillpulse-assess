package com.skillpulse.assess.repository;

import com.skillpulse.assess.entity.Submission;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface SubmissionRepository extends JpaRepository<Submission, Long> {
    List<Submission> findByStudentIdOrderBySubmittedAtDesc(Long studentId);
    List<Submission> findByStatusOrderBySubmittedAtDesc(String status);
    List<Submission> findByAssessmentDepartmentSlugOrderBySubmittedAtDesc(String slug);
    List<Submission> findAllByOrderBySubmittedAtDesc();
    Optional<Submission> findBySessionIdAndStudentId(Long sessionId, Long studentId);
}
