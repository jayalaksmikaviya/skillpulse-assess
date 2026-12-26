package com.skillpulse.assess.controller;

import com.skillpulse.assess.entity.Department;
import com.skillpulse.assess.entity.Question;
import com.skillpulse.assess.entity.QuestionType;
import com.skillpulse.assess.repository.DepartmentRepository;
import com.skillpulse.assess.repository.QuestionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/questions")
@PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
public class QuestionController {
    private final QuestionRepository questionRepo;
    private final DepartmentRepository deptRepo;

    public QuestionController(QuestionRepository questionRepo, DepartmentRepository deptRepo) {
        this.questionRepo = questionRepo;
        this.deptRepo = deptRepo;
    }

    @GetMapping
    public List<Question> list(@RequestParam(required = false) String departmentSlug,
                               @RequestParam(required = false) String type) {
        if (departmentSlug != null && !departmentSlug.isBlank() && !"all".equalsIgnoreCase(departmentSlug)) {
            if (type != null && !type.isBlank() && !"all".equalsIgnoreCase(type)) {
                return questionRepo.findByDepartmentSlugAndType(departmentSlug, QuestionType.valueOf(type.toUpperCase()));
            }
            return questionRepo.findByDepartmentSlug(departmentSlug);
        }
        return questionRepo.findAll();
    }

    @PostMapping
    public ResponseEntity<Question> create(@RequestBody Map<String, Object> body) {
        String slug = String.valueOf(body.getOrDefault("departmentSlug", "java-fullstack"));
        Department dept = deptRepo.findBySlug(slug)
                .orElseThrow(() -> new NoSuchElementException("Department not found: " + slug));

        Question q = new Question();
        q.setDepartment(dept);
        q.setType(QuestionType.valueOf(String.valueOf(body.getOrDefault("type", "MCQ")).toUpperCase()));
        q.setDifficulty(String.valueOf(body.getOrDefault("difficulty", "Intermediate")));
        q.setMarks(Integer.parseInt(String.valueOf(body.getOrDefault("marks", 10))));
        q.setPrompt(String.valueOf(body.get("prompt")));
        if (body.get("optionsJson") != null) q.setOptionsJson(String.valueOf(body.get("optionsJson")));
        if (body.get("correctIndicesJson") != null) q.setCorrectIndicesJson(String.valueOf(body.get("correctIndicesJson")));
        if (body.get("language") != null) q.setLanguage(String.valueOf(body.get("language")));
        if (body.get("starterCode") != null) q.setStarterCode(String.valueOf(body.get("starterCode")));
        if (body.get("rubric") != null) q.setRubric(String.valueOf(body.get("rubric")));
        if (body.get("explanation") != null) q.setExplanation(String.valueOf(body.get("explanation")));

        return ResponseEntity.status(HttpStatus.CREATED).body(questionRepo.save(q));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        questionRepo.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
