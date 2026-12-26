package com.skillpulse.assess.controller;

import com.skillpulse.assess.entity.Assessment;
import com.skillpulse.assess.entity.Department;
import com.skillpulse.assess.entity.Question;
import com.skillpulse.assess.repository.AssessmentRepository;
import com.skillpulse.assess.repository.DepartmentRepository;
import com.skillpulse.assess.repository.QuestionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/assessments")
public class AssessmentController {
    private final AssessmentRepository assessmentRepo;
    private final DepartmentRepository deptRepo;
    private final QuestionRepository questionRepo;

    public AssessmentController(AssessmentRepository assessmentRepo, DepartmentRepository deptRepo, QuestionRepository questionRepo) {
        this.assessmentRepo = assessmentRepo;
        this.deptRepo = deptRepo;
        this.questionRepo = questionRepo;
    }

    @GetMapping
    public List<Assessment> list(@RequestParam(required = false) String departmentSlug,
                                 @RequestParam(required = false) String status) {
        if (departmentSlug != null && !departmentSlug.isBlank() && !"all".equalsIgnoreCase(departmentSlug)) {
            return assessmentRepo.findByDepartmentSlug(departmentSlug);
        }
        if (status != null && !status.isBlank() && !"all".equalsIgnoreCase(status)) {
            return assessmentRepo.findByStatus(status);
        }
        return assessmentRepo.findAll();
    }

    @GetMapping("/{id}")
    public Assessment getOne(@PathVariable Long id) {
        return assessmentRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Assessment not found: " + id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public ResponseEntity<Assessment> create(@RequestBody Map<String, Object> body, Authentication auth) {
        Assessment a = new Assessment();
        applyFields(a, body, auth != null ? auth.getName() : "Trainer");
        return ResponseEntity.status(HttpStatus.CREATED).body(assessmentRepo.save(a));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public Assessment update(@PathVariable Long id, @RequestBody Map<String, Object> body, Authentication auth) {
        Assessment a = assessmentRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Assessment not found: " + id));
        applyFields(a, body, a.getCreatedBy());
        return assessmentRepo.save(a);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        assessmentRepo.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private void applyFields(Assessment a, Map<String, Object> body, String creator) {
        String slug = String.valueOf(body.getOrDefault("departmentSlug", a.getDepartment() != null ? a.getDepartment().getSlug() : "java-fullstack"));
        Department dept = deptRepo.findBySlug(slug)
                .orElseThrow(() -> new NoSuchElementException("Department not found: " + slug));
        a.setDepartment(dept);
        a.setTitle(String.valueOf(body.get("title")));
        a.setDifficulty(String.valueOf(body.getOrDefault("difficulty", "Intermediate")));
        a.setDurationMin(Integer.parseInt(String.valueOf(body.getOrDefault("durationMin", 30))));
        a.setPassingScore(Integer.parseInt(String.valueOf(body.getOrDefault("passingScore", 65))));
        a.setStatus(String.valueOf(body.getOrDefault("status", "Published")));
        if (body.get("description") != null) a.setDescription(String.valueOf(body.get("description")));
        a.setCreatedBy(creator);
        if (body.get("requireFullscreen") != null) a.setRequireFullscreen(Boolean.parseBoolean(String.valueOf(body.get("requireFullscreen"))));
        if (body.get("blockCopyPaste") != null) a.setBlockCopyPaste(Boolean.parseBoolean(String.valueOf(body.get("blockCopyPaste"))));
        if (body.get("autoSubmitOnViolation") != null) a.setAutoSubmitOnViolation(Boolean.parseBoolean(String.valueOf(body.get("autoSubmitOnViolation"))));
        if (body.get("maxTabSwitches") != null) a.setMaxTabSwitches(Integer.parseInt(String.valueOf(body.get("maxTabSwitches"))));
        if (body.get("questionIds") instanceof List<?> ids) {
            List<Long> qIds = ids.stream().map(v -> Long.parseLong(String.valueOf(v))).toList();
            List<Question> qs = questionRepo.findAllById(qIds);
            a.setQuestions(qs);
        }
    }
}
