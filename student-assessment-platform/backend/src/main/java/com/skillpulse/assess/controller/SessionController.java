package com.skillpulse.assess.controller;

import com.skillpulse.assess.entity.SessionParticipant;
import com.skillpulse.assess.entity.SessionStatus;
import com.skillpulse.assess.entity.TestSession;
import com.skillpulse.assess.repository.ProctorEventRepository;
import com.skillpulse.assess.repository.SessionParticipantRepository;
import com.skillpulse.assess.repository.TestSessionRepository;
import com.skillpulse.assess.service.SessionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/sessions")
public class SessionController {
    private final SessionService sessionService;
    private final TestSessionRepository sessionRepo;
    private final SessionParticipantRepository participantRepo;
    private final ProctorEventRepository eventRepo;

    public SessionController(SessionService sessionService, TestSessionRepository sessionRepo,
                             SessionParticipantRepository participantRepo, ProctorEventRepository eventRepo) {
        this.sessionService = sessionService;
        this.sessionRepo = sessionRepo;
        this.participantRepo = participantRepo;
        this.eventRepo = eventRepo;
    }

    @GetMapping
    public List<TestSession> listSessions() {
        return sessionRepo.findAllByOrderByStartedAtDesc();
    }

    @PostMapping("/host")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public ResponseEntity<TestSession> host(@RequestBody Map<String, Object> body, Authentication auth) {
        Long assessmentId = Long.parseLong(String.valueOf(body.get("assessmentId")));
        String title = body.get("title") != null ? String.valueOf(body.get("title")) : null;
        String batch = body.get("batch") != null ? String.valueOf(body.get("batch")) : null;
        String mode = body.get("mode") != null ? String.valueOf(body.get("mode")) : "Live Proctored";
        Integer durationMin = body.get("durationMin") != null ? Integer.parseInt(String.valueOf(body.get("durationMin"))) : null;
        String broadcast = body.get("broadcastMessage") != null ? String.valueOf(body.get("broadcastMessage")) : "";
        boolean startNow = body.get("startNow") == null || Boolean.parseBoolean(String.valueOf(body.get("startNow")));
        List<Long> studentIds = body.get("studentIds") instanceof List<?> list
                ? list.stream().map(v -> Long.parseLong(String.valueOf(v))).toList()
                : List.of();

        String hostName = auth != null ? auth.getName() : "Trainer";
        TestSession created = sessionService.hostSession(assessmentId, title, batch, mode, durationMin, broadcast, startNow, studentIds, hostName);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/{id}/monitor")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public Map<String, Object> monitorSnapshot(@PathVariable Long id) {
        TestSession s = sessionRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Session not found: " + id));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("session", s);
        out.put("participants", participantRepo.findBySessionId(id));
        out.put("events", eventRepo.findTop50BySessionIdOrderByCreatedAtDesc(id));
        return out;
    }

    @PostMapping("/join/{joinCode}")
    public Map<String, Object> joinByCode(@PathVariable String joinCode, Authentication auth) {
        Long studentId = Long.parseLong(String.valueOf(auth.getCredentials()));
        SessionParticipant p = sessionService.studentJoinByCode(joinCode, studentId);
        TestSession s = sessionRepo.findById(p.getSessionId())
                .orElseThrow(() -> new NoSuchElementException("Session not found"));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("sessionId", s.getId());
        out.put("joinCode", s.getJoinCode());
        out.put("title", s.getTitle());
        out.put("status", s.getStatus().name());
        out.put("broadcastMessage", s.getBroadcastMessage());
        out.put("participant", p);
        out.put("assessmentId", s.getAssessment().getId());
        out.put("durationMin", s.getDurationMin());
        out.put("extraMinutes", s.getExtraMinutes());
        out.put("questions", s.getAssessment().getQuestions().stream().map(q -> {
            Map<String, Object> qm = new LinkedHashMap<>();
            qm.put("id", q.getId());
            qm.put("type", q.getType().name());
            qm.put("difficulty", q.getDifficulty());
            qm.put("marks", q.getMarks());
            qm.put("prompt", q.getPrompt());
            qm.put("optionsJson", q.getOptionsJson());
            qm.put("language", q.getLanguage());
            qm.put("starterCode", q.getStarterCode());
            // Omit correctIndicesJson so students cannot inspect answers in dev tools
            return qm;
        }).toList());
        return out;
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public TestSession updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        SessionStatus next = SessionStatus.valueOf(body.getOrDefault("status", "LIVE").toUpperCase());
        return sessionService.updateSessionStatus(id, next);
    }

    @PostMapping("/{id}/broadcast")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public TestSession broadcast(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return sessionService.broadcast(id, body.getOrDefault("message", ""));
    }

    @PostMapping("/{id}/extend")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public TestSession extendAll(@PathVariable Long id, @RequestBody Map<String, Integer> body) {
        return sessionService.extendAll(id, body.getOrDefault("minutes", 5));
    }

    @PostMapping("/{id}/participants/{studentId}/action")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public SessionParticipant monitorAction(@PathVariable Long id, @PathVariable Long studentId,
                                            @RequestBody Map<String, Object> body) {
        String action = String.valueOf(body.get("action"));
        String message = body.get("message") != null ? String.valueOf(body.get("message")) : null;
        Integer minutes = body.get("minutes") != null ? Integer.parseInt(String.valueOf(body.get("minutes"))) : 5;
        return sessionService.applyMonitorAction(id, studentId, action, message, minutes);
    }

    @PostMapping("/{id}/heartbeat")
    public SessionParticipant heartbeat(@PathVariable Long id, @RequestBody Map<String, Object> body, Authentication auth) {
        Long studentId = Long.parseLong(String.valueOf(auth.getCredentials()));
        int currentQ = Integer.parseInt(String.valueOf(body.getOrDefault("currentQ", 1)));
        int answered = Integer.parseInt(String.valueOf(body.getOrDefault("answeredCount", 0)));
        int remSec = Integer.parseInt(String.valueOf(body.getOrDefault("remainingSec", 0)));
        boolean fs = Boolean.parseBoolean(String.valueOf(body.getOrDefault("fullscreen", true)));
        return sessionService.recordHeartbeat(id, studentId, currentQ, answered, remSec, fs);
    }

    @PostMapping("/{id}/violation")
    public Map<String, Object> violation(@PathVariable Long id, @RequestBody Map<String, String> body, Authentication auth) {
        Long studentId = Long.parseLong(String.valueOf(auth.getCredentials()));
        return sessionService.recordViolation(id, studentId, body.getOrDefault("reason", "Tab Switch"));
    }
}
