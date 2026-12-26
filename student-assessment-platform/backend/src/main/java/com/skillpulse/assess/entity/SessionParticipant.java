package com.skillpulse.assess.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "session_participants", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"session_id", "student_id"})
})
public class SessionParticipant {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "session_id")
    private TestSession session;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "student_id")
    private User student;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ParticipantStatus status = ParticipantStatus.NOT_STARTED;

    private int currentQ = 1;
    private int totalQ = 1;
    private int answeredCount = 0;
    private int tabSwitches = 0;
    private boolean fullscreen = false;
    private int remainingSec = 1800;
    private int integrityScore = 100;
    private int extraMinutes = 0;

    @Column(columnDefinition = "TEXT")
    private String warningMessage;

    private Instant lastHeartbeat;

    public SessionParticipant() {}

    public Long getId() { return id; }
    public Long getSessionId() { return session != null ? session.getId() : null; }
    public TestSession getSession() { return session; }
    public void setSession(TestSession session) { this.session = session; }
    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }
    public ParticipantStatus getStatus() { return status; }
    public void setStatus(ParticipantStatus status) { this.status = status; }
    public int getCurrentQ() { return currentQ; }
    public void setCurrentQ(int currentQ) { this.currentQ = currentQ; }
    public int getTotalQ() { return totalQ; }
    public void setTotalQ(int totalQ) { this.totalQ = totalQ; }
    public int getAnsweredCount() { return answeredCount; }
    public void setAnsweredCount(int answeredCount) { this.answeredCount = answeredCount; }
    public int getTabSwitches() { return tabSwitches; }
    public void setTabSwitches(int tabSwitches) { this.tabSwitches = tabSwitches; }
    public boolean isFullscreen() { return fullscreen; }
    public void setFullscreen(boolean fullscreen) { this.fullscreen = fullscreen; }
    public int getRemainingSec() { return remainingSec; }
    public void setRemainingSec(int remainingSec) { this.remainingSec = remainingSec; }
    public int getIntegrityScore() { return integrityScore; }
    public void setIntegrityScore(int integrityScore) { this.integrityScore = integrityScore; }
    public int getExtraMinutes() { return extraMinutes; }
    public void setExtraMinutes(int extraMinutes) { this.extraMinutes = extraMinutes; }
    public String getWarningMessage() { return warningMessage; }
    public void setWarningMessage(String warningMessage) { this.warningMessage = warningMessage; }
    public Instant getLastHeartbeat() { return lastHeartbeat; }
    public void setLastHeartbeat(Instant lastHeartbeat) { this.lastHeartbeat = lastHeartbeat; }
}
