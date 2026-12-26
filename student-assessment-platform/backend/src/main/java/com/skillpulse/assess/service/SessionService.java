package com.skillpulse.assess.service;

import com.skillpulse.assess.entity.*;
import com.skillpulse.assess.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

@Service
public class SessionService {
    private static final SecureRandom RNG = new SecureRandom();

    private final TestSessionRepository sessionRepo;
    private final AssessmentRepository assessmentRepo;
    private final SessionParticipantRepository participantRepo;
    private final UserRepository userRepo;
    private final ProctorEventRepository eventRepo;
    private final LiveEventPublisher publisher;

    public SessionService(TestSessionRepository sessionRepo, AssessmentRepository assessmentRepo,
                          SessionParticipantRepository participantRepo, UserRepository userRepo,
                          ProctorEventRepository eventRepo, LiveEventPublisher publisher) {
        this.sessionRepo = sessionRepo;
        this.assessmentRepo = assessmentRepo;
        this.participantRepo = participantRepo;
        this.userRepo = userRepo;
        this.eventRepo = eventRepo;
        this.publisher = publisher;
    }

    public String generateJoinCode(Department dept) {
        String prefix = (dept != null && dept.getShortCode() != null ? dept.getShortCode() : "TST")
                .replaceAll("[^A-Za-z]", "").toUpperCase();
        if (prefix.length() > 3) prefix = prefix.substring(0, 3);
        while (prefix.length() < 3) prefix += "X";
        for (int i = 0; i < 20; i++) {
            String code = prefix + (100 + RNG.nextInt(900));
            if (!sessionRepo.existsByJoinCodeIgnoreCase(code)) return code;
        }
        return prefix + (1000 + RNG.nextInt(9000));
    }

    @Transactional
    public TestSession hostSession(Long assessmentId, String title, String batch, String mode,
                                   Integer durationMin, String broadcastMessage, boolean startNow,
                                   List<Long> studentIds, String hostName) {
        Assessment as = assessmentRepo.findById(assessmentId)
                .orElseThrow(() -> new NoSuchElementException("Assessment not found: " + assessmentId));

        TestSession session = new TestSession();
        session.setAssessment(as);
        session.setDepartment(as.getDepartment());
        session.setTitle(title != null && !title.isBlank() ? title : as.getTitle() + " — Live");
        session.setBatch(batch != null && !batch.isBlank() ? batch : "All Batches");
        session.setJoinCode(generateJoinCode(as.getDepartment()));
        session.setMode(mode != null ? mode : "Live Proctored");
        session.setStatus(startNow ? SessionStatus.LIVE : SessionStatus.SCHEDULED);
        session.setHostName(hostName);
        session.setDurationMin(durationMin != null && durationMin > 0 ? durationMin : as.getDurationMin());
        session.setBroadcastMessage(broadcastMessage);
        session.setStartedAt(Instant.now());
        session = sessionRepo.save(session);

        List<User> assigned;
        if (studentIds != null && !studentIds.isEmpty()) {
            assigned = userRepo.findAllById(studentIds);
        } else if (batch != null && !batch.isBlank() && !"All Batches".equalsIgnoreCase(batch)) {
            assigned = userRepo.findByDepartmentSlugAndBatchAndRole(as.getDepartment().getSlug(), batch, Role.STUDENT);
        } else {
            assigned = userRepo.findByDepartmentSlugAndRole(as.getDepartment().getSlug(), Role.STUDENT);
        }

        int totalQ = as.getQuestions().size();
        for (User stu : assigned) {
            SessionParticipant p = new SessionParticipant();
            p.setSession(session);
            p.setStudent(stu);
            p.setStatus(ParticipantStatus.NOT_STARTED);
            p.setTotalQ(Math.max(1, totalQ));
            p.setRemainingSec(session.getDurationMin() * 60);
            participantRepo.save(p);
        }

        ProctorEvent ev = eventRepo.save(new ProctorEvent(session, null, "HOST", "success",
                hostName + " hosted \"" + session.getTitle() + "\" (Code: " + session.getJoinCode() + ") for " + assigned.size() + " students."));
        publisher.publishSessionEvent(session.getId(), "SESSION_HOSTED", Map.of("joinCode", session.getJoinCode(), "message", ev.getMessage()));
        return session;
    }

    @Transactional
    public SessionParticipant studentJoinByCode(String joinCode, Long studentId) {
        TestSession session = sessionRepo.findByJoinCodeIgnoreCase(joinCode.trim())
                .orElseThrow(() -> new NoSuchElementException("No session found with code: " + joinCode));
        if (session.getStatus() != SessionStatus.LIVE) {
            throw new IllegalStateException("Session " + session.getJoinCode() + " is currently " + session.getStatus());
        }
        User student = userRepo.findById(studentId)
                .orElseThrow(() -> new NoSuchElementException("Student not found: " + studentId));

        SessionParticipant p = participantRepo.findBySessionIdAndStudentId(session.getId(), studentId)
                .orElseGet(() -> {
                    SessionParticipant np = new SessionParticipant();
                    np.setSession(session);
                    np.setStudent(student);
                    np.setTotalQ(Math.max(1, session.getAssessment().getQuestions().size()));
                    np.setRemainingSec((session.getDurationMin() + session.getExtraMinutes()) * 60);
                    return np;
                });

        if (p.getStatus() == ParticipantStatus.SUBMITTED || p.getStatus() == ParticipantStatus.FORCE_ENDED) {
            throw new IllegalStateException("You have already completed this assessment.");
        }
        if (p.getStatus() == ParticipantStatus.NOT_STARTED) {
            p.setStatus(ParticipantStatus.IN_PROGRESS);
            eventRepo.save(new ProctorEvent(session, student, "JOIN", "info", student.getFullName() + " joined session " + session.getJoinCode()));
        }
        p.setFullscreen(true);
        p.setLastHeartbeat(Instant.now());
        p = participantRepo.save(p);
        publisher.publishSessionEvent(session.getId(), "STUDENT_JOINED", Map.of("studentId", studentId, "name", student.getFullName()));
        return p;
    }

    @Transactional
    public SessionParticipant recordHeartbeat(Long sessionId, Long studentId, int currentQ, int answeredCount,
                                              int remainingSec, boolean fullscreen) {
        SessionParticipant p = participantRepo.findBySessionIdAndStudentId(sessionId, studentId)
                .orElseThrow(() -> new NoSuchElementException("Participant not enrolled in session"));
        if (p.getStatus() == ParticipantStatus.SUBMITTED || p.getStatus() == ParticipantStatus.FORCE_ENDED) {
            return p;
        }
        p.setCurrentQ(currentQ);
        p.setAnsweredCount(answeredCount);
        p.setRemainingSec(Math.max(0, remainingSec));
        p.setFullscreen(fullscreen);
        p.setLastHeartbeat(Instant.now());
        p = participantRepo.save(p);

        publisher.publishSessionEvent(sessionId, "HEARTBEAT", Map.of(
                "studentId", studentId, "currentQ", currentQ, "answeredCount", answeredCount,
                "remainingSec", p.getRemainingSec(), "status", p.getStatus().name()
        ));
        return p;
    }

    @Transactional
    public Map<String, Object> recordViolation(Long sessionId, Long studentId, String reason) {
        TestSession session = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new NoSuchElementException("Session not found"));
        SessionParticipant p = participantRepo.findBySessionIdAndStudentId(sessionId, studentId)
                .orElseThrow(() -> new NoSuchElementException("Participant not found"));

        p.setTabSwitches(p.getTabSwitches() + 1);
        p.setIntegrityScore(Math.max(0, 100 - p.getTabSwitches() * 16));
        p.setFullscreen(false);
        p.setLastHeartbeat(Instant.now());
        if (p.getTabSwitches() >= 2) {
            p.setStatus(ParticipantStatus.FLAGGED);
        }
        participantRepo.save(p);

        int limit = session.getAssessment().getMaxTabSwitches();
        boolean autoSubmit = session.getAssessment().isAutoSubmitOnViolation() && p.getTabSwitches() >= limit;

        String msg = p.getStudent().getFullName() + " triggered " + reason + " (#" + p.getTabSwitches() + "/" + limit + ") in " + session.getJoinCode();
        eventRepo.save(new ProctorEvent(session, p.getStudent(), "TAB_SWITCH", "danger", msg));
        publisher.publishSessionEvent(sessionId, "VIOLATION", Map.of(
                "studentId", studentId, "tabSwitches", p.getTabSwitches(), "limit", limit,
                "integrity", p.getIntegrityScore(), "autoSubmit", autoSubmit, "message", msg
        ));

        return Map.of("tabSwitches", p.getTabSwitches(), "limit", limit,
                "integrityScore", p.getIntegrityScore(), "autoSubmit", autoSubmit);
    }

    @Transactional
    public TestSession updateSessionStatus(Long sessionId, SessionStatus next) {
        TestSession s = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new NoSuchElementException("Session not found"));
        s.setStatus(next);
        if (next == SessionStatus.ENDED) {
            s.setEndedAt(Instant.now());
            List<SessionParticipant> parts = participantRepo.findBySessionId(sessionId);
            for (SessionParticipant p : parts) {
                if (p.getStatus() == ParticipantStatus.IN_PROGRESS || p.getStatus() == ParticipantStatus.FLAGGED || p.getStatus() == ParticipantStatus.PAUSED) {
                    p.setStatus(ParticipantStatus.FORCE_ENDED);
                    p.setRemainingSec(0);
                    participantRepo.save(p);
                }
            }
        }
        s = sessionRepo.save(s);
        eventRepo.save(new ProctorEvent(s, null, "STATUS", next == SessionStatus.ENDED ? "warning" : "info",
                "Session " + s.getJoinCode() + " changed to " + next));
        publisher.publishSessionEvent(sessionId, "SESSION_STATUS", Map.of("status", next.name()));
        return s;
    }

    @Transactional
    public TestSession broadcast(Long sessionId, String message) {
        TestSession s = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new NoSuchElementException("Session not found"));
        s.setBroadcastMessage(message != null ? message.trim() : "");
        s = sessionRepo.save(s);
        if (!s.getBroadcastMessage().isEmpty()) {
            eventRepo.save(new ProctorEvent(s, null, "BROADCAST", "info", "Broadcast to " + s.getJoinCode() + ": " + s.getBroadcastMessage()));
        }
        publisher.publishSessionEvent(sessionId, "BROADCAST", Map.of("message", s.getBroadcastMessage()));
        return s;
    }

    @Transactional
    public TestSession extendAll(Long sessionId, int minutes) {
        TestSession s = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new NoSuchElementException("Session not found"));
        int mins = Math.max(1, minutes);
        s.setExtraMinutes(s.getExtraMinutes() + mins);
        s = sessionRepo.save(s);

        for (SessionParticipant p : participantRepo.findBySessionId(sessionId)) {
            if (p.getStatus() != ParticipantStatus.SUBMITTED && p.getStatus() != ParticipantStatus.FORCE_ENDED) {
                p.setExtraMinutes(p.getExtraMinutes() + mins);
                p.setRemainingSec(p.getRemainingSec() + mins * 60);
                participantRepo.save(p);
            }
        }
        eventRepo.save(new ProctorEvent(s, null, "EXTEND", "info", "Granted +" + mins + "m to all students in " + s.getJoinCode()));
        publisher.publishSessionEvent(sessionId, "EXTEND_ALL", Map.of("minutes", mins));
        return s;
    }

    @Transactional
    public SessionParticipant applyMonitorAction(Long sessionId, Long studentId, String action, String message, Integer minutes) {
        TestSession s = sessionRepo.findById(sessionId)
                .orElseThrow(() -> new NoSuchElementException("Session not found"));
        SessionParticipant p = participantRepo.findBySessionIdAndStudentId(sessionId, studentId)
                .orElseThrow(() -> new NoSuchElementException("Participant not found"));
        String name = p.getStudent().getFullName();

        switch (action.toLowerCase()) {
            case "warn" -> {
                String warn = (message != null && !message.isBlank()) ? message : "Please stay focused on your assessment window.";
                p.setWarningMessage(warn);
                eventRepo.save(new ProctorEvent(s, p.getStudent(), "WARN", "warning", "Warning sent to " + name + ": " + warn));
            }
            case "extend" -> {
                int mins = minutes != null && minutes > 0 ? minutes : 5;
                p.setExtraMinutes(p.getExtraMinutes() + mins);
                p.setRemainingSec(p.getRemainingSec() + mins * 60);
                eventRepo.save(new ProctorEvent(s, p.getStudent(), "EXTEND", "info", name + " granted +" + mins + " min extension."));
            }
            case "pause" -> {
                p.setStatus(ParticipantStatus.PAUSED);
                p.setWarningMessage(message != null ? message : "Paused by trainer.");
                eventRepo.save(new ProctorEvent(s, p.getStudent(), "PAUSE", "warning", name + " paused by trainer."));
            }
            case "resume" -> {
                p.setStatus(p.getTabSwitches() >= 2 ? ParticipantStatus.FLAGGED : ParticipantStatus.IN_PROGRESS);
                p.setWarningMessage("");
                eventRepo.save(new ProctorEvent(s, p.getStudent(), "RESUME", "info", name + " resumed by trainer."));
            }
            case "flag" -> {
                p.setStatus(ParticipantStatus.FLAGGED);
                p.setIntegrityScore(Math.max(0, p.getIntegrityScore() - 10));
                eventRepo.save(new ProctorEvent(s, p.getStudent(), "FLAG", "danger", name + " manually flagged by trainer."));
            }
            case "clear-flag" -> {
                p.setStatus(ParticipantStatus.IN_PROGRESS);
                p.setWarningMessage("");
                eventRepo.save(new ProctorEvent(s, p.getStudent(), "CLEAR_FLAG", "success", "Flag cleared for " + name));
            }
            case "force-submit" -> {
                p.setStatus(ParticipantStatus.FORCE_ENDED);
                p.setRemainingSec(0);
                eventRepo.save(new ProctorEvent(s, p.getStudent(), "FORCE_END", "danger", "Trainer force-ended " + name + "'s exam."));
            }
            default -> throw new IllegalArgumentException("Unknown monitor action: " + action);
        }

        p = participantRepo.save(p);
        publisher.publishSessionEvent(sessionId, "MONITOR_ACTION", Map.of(
                "studentId", studentId, "action", action, "status", p.getStatus().name(),
                "warning", Objects.toString(p.getWarningMessage(), ""), "extraMinutes", p.getExtraMinutes()
        ));
        return p;
    }
}
