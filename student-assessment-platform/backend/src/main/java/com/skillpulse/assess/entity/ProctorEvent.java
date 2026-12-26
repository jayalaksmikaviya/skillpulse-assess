package com.skillpulse.assess.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "proctor_events")
public class ProctorEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id")
    private TestSession session;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "student_id")
    private User student;

    @Column(nullable = false, length = 40)
    private String eventType; // JOIN | TAB_SWITCH | WARN | PAUSE | RESUME | EXTEND | BROADCAST | SUBMIT | FORCE_END

    @Column(nullable = false, length = 15)
    private String severity = "info"; // info | warning | danger | success

    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    private Instant createdAt = Instant.now();

    public ProctorEvent() {}

    public ProctorEvent(TestSession session, User student, String eventType, String severity, String message) {
        this.session = session;
        this.student = student;
        this.eventType = eventType;
        this.severity = severity;
        this.message = message;
    }

    public Long getId() { return id; }
    public Long getSessionId() { return session != null ? session.getId() : null; }
    public TestSession getSession() { return session; }
    public User getStudent() { return student; }
    public String getEventType() { return eventType; }
    public String getSeverity() { return severity; }
    public String getMessage() { return message; }
    public Instant getCreatedAt() { return createdAt; }
}
