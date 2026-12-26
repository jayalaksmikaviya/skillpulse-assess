package com.skillpulse.assess.controller;

import com.skillpulse.assess.entity.Department;
import com.skillpulse.assess.entity.Role;
import com.skillpulse.assess.entity.User;
import com.skillpulse.assess.repository.AssessmentRepository;
import com.skillpulse.assess.repository.DepartmentRepository;
import com.skillpulse.assess.repository.QuestionRepository;
import com.skillpulse.assess.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api")
public class DepartmentController {
    private final DepartmentRepository deptRepo;
    private final UserRepository userRepo;
    private final AssessmentRepository assessmentRepo;
    private final QuestionRepository questionRepo;
    private final PasswordEncoder encoder;

    public DepartmentController(DepartmentRepository deptRepo, UserRepository userRepo,
                                AssessmentRepository assessmentRepo, QuestionRepository questionRepo,
                                PasswordEncoder encoder) {
        this.deptRepo = deptRepo;
        this.userRepo = userRepo;
        this.assessmentRepo = assessmentRepo;
        this.questionRepo = questionRepo;
        this.encoder = encoder;
    }

    @GetMapping("/departments")
    public List<Map<String, Object>> listDepartments() {
        return deptRepo.findAll().stream().map(d -> {
            List<User> students = userRepo.findByDepartmentSlugAndRole(d.getSlug(), Role.STUDENT);
            int avgScore = students.isEmpty() ? 0 :
                    (int) Math.round(students.stream().mapToInt(User::getAvgScore).average().orElse(0));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", d.getId());
            m.put("slug", d.getSlug());
            m.put("name", d.getName());
            m.put("shortCode", d.getShortCode());
            m.put("color", d.getColor());
            m.put("bgColor", d.getBgColor());
            m.put("leadTrainer", d.getLeadTrainer());
            m.put("batches", d.getBatches());
            m.put("studentCount", students.size());
            m.put("assessmentCount", assessmentRepo.findByDepartmentSlug(d.getSlug()).size());
            m.put("questionCount", questionRepo.findByDepartmentSlug(d.getSlug()).size());
            m.put("avgScore", avgScore);
            return m;
        }).toList();
    }

    @GetMapping("/departments/{slug}/students")
    public List<User> studentsByDepartment(@PathVariable String slug) {
        return userRepo.findByDepartmentSlugAndRole(slug, Role.STUDENT);
    }

    @GetMapping("/students")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public List<User> allStudents(@RequestParam(required = false) String departmentSlug) {
        if (departmentSlug != null && !departmentSlug.isBlank() && !"all".equalsIgnoreCase(departmentSlug)) {
            return userRepo.findByDepartmentSlugAndRole(departmentSlug, Role.STUDENT);
        }
        return userRepo.findByRole(Role.STUDENT);
    }

    @GetMapping("/trainers")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public List<User> allTrainers() {
        return userRepo.findByRole(Role.TRAINER);
    }

    @PostMapping("/students")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public ResponseEntity<User> enrollStudent(@RequestBody Map<String, String> body) {
        String fullName = body.getOrDefault("fullName", "").trim();
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String slug = body.getOrDefault("departmentSlug", "java-fullstack");
        String batch = body.getOrDefault("batch", "");
        String rawPassword = body.getOrDefault("password", "password123");

        if (fullName.isBlank() || email.isBlank()) {
            throw new IllegalArgumentException("Student name and email are required.");
        }
        if (userRepo.existsByEmailIgnoreCase(email)) {
            throw new IllegalStateException("Email already registered: " + email);
        }
        Department dept = deptRepo.findBySlug(slug)
                .orElseThrow(() -> new NoSuchElementException("Department not found: " + slug));
        if (batch.isBlank() && !dept.getBatches().isEmpty()) {
            batch = dept.getBatches().get(0);
        }
        User created = userRepo.save(new User(fullName, email, encoder.encode(rawPassword), Role.STUDENT, dept, batch));
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
