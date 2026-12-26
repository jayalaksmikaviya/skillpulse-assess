package com.skillpulse.assess.repository;

import com.skillpulse.assess.entity.Assessment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AssessmentRepository extends JpaRepository<Assessment, Long> {
    List<Assessment> findByDepartmentSlug(String slug);
    List<Assessment> findByStatus(String status);
}
