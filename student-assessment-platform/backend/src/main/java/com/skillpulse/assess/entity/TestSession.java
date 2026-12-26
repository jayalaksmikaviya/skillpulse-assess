package com.skillpulse.assess.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "test_sessions")
public class TestSession {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "assessment_id")
    private Assessment assessment;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(nullable = false, length = 180)
    private String title;

    @Column(length = 60)
    private String batch;

    @Column(nullable = false, unique = true, length = 12)
    private String joinCode;

    @Column(nullable = false, length = 30)
    private String mode = "Live Proctored"; // Live Proctored | Self-Paced

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SessionStatus status = SessionStatus.LIVE;

    @Column(length = 120)
    private String hostName;

    private int durationMin = 30;
    private int extraMinutes = 0;

    @Column(columnDefinition = "TEXT")
    private String broadcastMessage;

    private Instant startedAt = Instant.now();
    private Instant endedAt;

    public TestSession() {}

    public Long getId() { return id; }
    public Assessment getAssessment() { return assessment; }
    public void setAssessment(Assessment assessment) { this.assessment = assessment; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getBatch() { return batch; }
    public void setBatch(String batch) { this.batch = batch; }
    public String getJoinCode() { return joinCode; }
    public void setJoinCode(String joinCode) { this.joinCode = joinCode; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public SessionStatus getStatus() { return status; }
    public void setStatus(SessionStatus status) { this.status = status; }
    public String getHostName() { return hostName; }
    public void setHostName(String hostName) { this.hostName = hostName; }
    public int getDurationMin() { return durationMin; }
    public void setDurationMin(int durationMin) { this.durationMin = durationMin; }
    public int getExtraMinutes() { return extraMinutes; }
    public void setExtraMinutes(int extraMinutes) { this.extraMinutes = extraMinutes; }
    public String getBroadcastMessage() { return broadcastMessage; }
    public void setBroadcastMessage(String broadcastMessage) { this.broadcastMessage = broadcastMessage; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getEndedAt() { return endedAt; }
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }
}
