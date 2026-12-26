package com.skillpulse.assess.repository;

import com.skillpulse.assess.entity.Question;
import com.skillpulse.assess.entity.QuestionType;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {
    List<Question> findByDepartmentSlug(String slug);
    List<Question> findByDepartmentSlugAndType(String slug, QuestionType type);
}
