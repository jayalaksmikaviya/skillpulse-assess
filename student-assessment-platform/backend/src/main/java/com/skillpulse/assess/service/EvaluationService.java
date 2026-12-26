package com.skillpulse.assess.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.skillpulse.assess.entity.*;
import com.skillpulse.assess.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class EvaluationService {
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final SubmissionRepository submissionRepo;
    private final TestSessionRepository sessionRepo;
    private final SessionParticipantRepository participantRepo;
    private final UserRepository userRepo;
    private final ProctorEventRepository eventRepo;
    private final LiveEventPublisher publisher;

    public EvaluationService(SubmissionRepository submissionRepo, TestSessionRepository sessionRepo,
                             SessionParticipantRepository participantRepo, UserRepository userRepo,
                             ProctorEventRepository eventRepo, LiveEventPublisher publisher) {
        this.submissionRepo = submissionRepo;
        this.sessionRepo = sessionRepo;
        this.participantRepo = participantRepo;
        this.userRepo = userRepo;
        this.eventRepo = eventRepo;
        this.publisher = publisher;
    }

    @Transactional
    public Submission submitExam(Long sessionId, Long studentId, Map<String, Object> answers) {
        TestSession session = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new NoSuchElementException("Session not found"));
        User student = userRepo.findById(studentId)
                .orElseThrow(() -> new NoSuchElementException("Student not found"));
        Assessment assessment = session.getAssessment();

        SessionParticipant participant = participantRepo.findBySessionIdAndStudentId(sessionId, studentId).orElse(null);
        int tabSwitches = participant != null ? participant.getTabSwitches() : 0;
        int integrity = participant != null ? participant.getIntegrityScore() : 100;

        int autoScore = 0;
        boolean needsManual = false;
        for (Question q : assessment.getQuestions()) {
            if (q.getType() == QuestionType.CODING || q.getType() == QuestionType.SHORT) {
                needsManual = true;
                continue;
            }
            Object rawAns = answers != null ? answers.get(String.valueOf(q.getId())) : null;
            if (rawAns == null) continue;
            List<Integer> expected = parseIntList(q.getCorrectIndicesJson());
            if (q.getType() == QuestionType.MCQ && expected.size() == 1) {
                int chosen = Integer.parseInt(String.valueOf(rawAns));
                if (chosen == expected.get(0)) autoScore += q.getMarks();
            } else if (q.getType() == QuestionType.MULTI && rawAns instanceof List<?> list) {
                List<Integer> chosen = list.stream().map(v -> Integer.parseInt(String.valueOf(v))).sorted().toList();
                List<Integer> expSorted = expected.stream().sorted().toList();
                if (chosen.equals(expSorted)) autoScore += q.getMarks();
            }
        }

        Submission sub = submissionRepo.findBySessionIdAndStudentId(sessionId, studentId).orElseGet(Submission::new);
        sub.setSession(session);
        sub.setAssessment(assessment);
        sub.setStudent(student);
        sub.setAutoScore(autoScore);
        sub.setTotalMarks(assessment.getTotalMarks());
        sub.setTabSwitches(tabSwitches);
        sub.setIntegrityScore(integrity);
        sub.setStatus(needsManual ? "Pending Review" : "Graded");
        sub.setSubmittedAt(Instant.now());
        if (!needsManual) {
            sub.setTrainerRemarks("Auto-graded immediately upon submission.");
            sub.setGradedAt(Instant.now());
        }
        try {
            sub.setAnswersJson(MAPPER.writeValueAsString(answers != null ? answers : Map.of()));
        } catch (Exception e) {
            sub.setAnswersJson("{}");
        }
        sub = submissionRepo.save(sub);

        if (participant != null) {
            participant.setStatus(ParticipantStatus.SUBMITTED);
            participant.setRemainingSec(0);
            participant.setAnsweredCount(answers != null ? answers.size() : 0);
            participant.setLastHeartbeat(Instant.now());
            participantRepo.save(participant);
        }

        if (!needsManual) updateStudentAverage(student);

        eventRepo.save(new ProctorEvent(session, student, "SUBMIT", "success",
                student.getFullName() + " submitted \"" + assessment.getTitle() + "\" (" + sub.getStatus() + ")"));
        publisher.publishSessionEvent(sessionId, "EXAM_SUBMITTED", Map.of(
                "studentId", studentId, "submissionId", sub.getId(), "status", sub.getStatus()
        ));
        return sub;
    }

    @Transactional
    public Submission evaluateSubmission(Long submissionId, Map<String, Map<String, Object>> manualGrades,
                                         String remarks, String status) {
        Submission sub = submissionRepo.findById(submissionId)
                .orElseThrow(() -> new NoSuchElementException("Submission not found"));

        int manualSum = 0;
        if (manualGrades != null) {
            for (Map<String, Object> g : manualGrades.values()) {
                Object m = g.get("marks");
                if (m instanceof Number num) manualSum += num.intValue();
                else if (m != null) manualSum += Integer.parseInt(String.valueOf(m));
            }
            try {
                sub.setManualGradesJson(MAPPER.writeValueAsString(manualGrades));
            } catch (Exception ignored) {}
        }

        sub.setManualScore(manualSum);
        sub.setTrainerRemarks(remarks);
        sub.setStatus(status != null && !status.isBlank() ? status : "Graded");
        if ("Graded".equalsIgnoreCase(sub.getStatus())) {
            sub.setGradedAt(Instant.now());
        }
        sub = submissionRepo.save(sub);
        if ("Graded".equalsIgnoreCase(sub.getStatus())) {
            updateStudentAverage(sub.getStudent());
        }
        return sub;
    }

    public String exportSubmissionsCsv() {
        StringBuilder sb = new StringBuilder();
        sb.append("Submission ID,Student,Email,Department,Batch,Assessment,Status,Auto Score,Manual Score,Final Score,Total Marks,Percentage,Tab Switches,Integrity %\n");
        for (Submission sub : submissionRepo.findAllByOrderBySubmittedAtDesc()) {
            int pct = sub.getTotalMarks() > 0 ? Math.round((sub.getFinalScore() * 100f) / sub.getTotalMarks()) : 0;
            sb.append(csv(sub.getId())).append(',')
              .append(csv(sub.getStudent().getFullName())).append(',')
              .append(csv(sub.getStudent().getEmail())).append(',')
              .append(csv(sub.getAssessment().getDepartment().getName())).append(',')
              .append(csv(sub.getStudent().getBatch())).append(',')
              .append(csv(sub.getAssessment().getTitle())).append(',')
              .append(csv(sub.getStatus())).append(',')
              .append(sub.getAutoScore()).append(',')
              .append(sub.getManualScore()).append(',')
              .append(sub.getFinalScore()).append(',')
              .append(sub.getTotalMarks()).append(',')
              .append(pct).append("%,")
              .append(sub.getTabSwitches()).append(',')
              .append(sub.getIntegrityScore()).append('\n');
        }
        return sb.toString();
    }

    private void updateStudentAverage(User student) {
        List<Submission> graded = submissionRepo.findByStudentIdOrderBySubmittedAtDesc(student.getId())
                .stream().filter(s -> "Graded".equalsIgnoreCase(s.getStatus()) && s.getTotalMarks() > 0).toList();
        if (!graded.isEmpty()) {
            double avg = graded.stream()
                    .mapToDouble(s -> (s.getFinalScore() * 100.0) / s.getTotalMarks())
                    .average().orElse(0);
            student.setAvgScore((int) Math.round(avg));
            userRepo.save(student);
        }
    }

    private List<Integer> parseIntList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return MAPPER.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private String csv(Object v) {
        String s = v == null ? "" : String.valueOf(v);
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
