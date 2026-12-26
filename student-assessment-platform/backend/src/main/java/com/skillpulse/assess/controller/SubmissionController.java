package com.skillpulse.assess.controller;

import com.skillpulse.assess.entity.Submission;
import com.skillpulse.assess.repository.SubmissionRepository;
import com.skillpulse.assess.service.EvaluationService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/submissions")
public class SubmissionController {
    private final EvaluationService evalService;
    private final SubmissionRepository submissionRepo;

    public SubmissionController(EvaluationService evalService, SubmissionRepository submissionRepo) {
        this.evalService = evalService;
        this.submissionRepo = submissionRepo;
    }

    @PostMapping("/submit")
    @SuppressWarnings("unchecked")
    public Submission submit(@RequestBody Map<String, Object> body, Authentication auth) {
        Long sessionId = Long.parseLong(String.valueOf(body.get("sessionId")));
        Long studentId = Long.parseLong(String.valueOf(auth.getCredentials()));
        Map<String, Object> answers = (Map<String, Object>) body.getOrDefault("answers", Map.of());
        return evalService.submitExam(sessionId, studentId, answers);
    }

    @GetMapping("/my")
    public List<Submission> mySubmissions(Authentication auth) {
        Long studentId = Long.parseLong(String.valueOf(auth.getCredentials()));
        return submissionRepo.findByStudentIdOrderBySubmittedAtDesc(studentId);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public List<Submission> list(@RequestParam(required = false) String status,
                                 @RequestParam(required = false) String departmentSlug) {
        if (status != null && !status.isBlank() && !"all".equalsIgnoreCase(status)) {
            return submissionRepo.findByStatusOrderBySubmittedAtDesc(status);
        }
        if (departmentSlug != null && !departmentSlug.isBlank() && !"all".equalsIgnoreCase(departmentSlug)) {
            return submissionRepo.findByAssessmentDepartmentSlugOrderBySubmittedAtDesc(departmentSlug);
        }
        return submissionRepo.findAllByOrderBySubmittedAtDesc();
    }

    @PostMapping("/{id}/evaluate")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    @SuppressWarnings("unchecked")
    public Submission evaluate(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Map<String, Map<String, Object>> manualGrades = (Map<String, Map<String, Object>>) body.getOrDefault("manualGrades", Map.of());
        String remarks = String.valueOf(body.getOrDefault("trainerRemarks", ""));
        String status = String.valueOf(body.getOrDefault("status", "Graded"));
        return evalService.evaluateSubmission(id, manualGrades, remarks, status);
    }

    @GetMapping("/export.csv")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public ResponseEntity<String> exportCsv() {
        String csv = evalService.exportSubmissionsCsv();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=skillpulse-report.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }
}
