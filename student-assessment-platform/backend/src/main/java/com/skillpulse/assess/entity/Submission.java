package com.skillpulse.assess.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "submissions", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"session_id", "student_id"})
})
public class Submission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "session_id")
    private TestSession session;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "assessment_id")
    private Assessment assessment;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "student_id")
    private User student;

    @Column(nullable = false, length = 30)
    private String status = "Pending Review"; // Pending Review | Graded

    private int autoScore = 0;
    private int manualScore = 0;
    private int totalMarks = 0;
    private int tabSwitches = 0;
    private int integrityScore = 100;

    @Column(columnDefinition = "TEXT")
    private String answersJson;

    @Column(columnDefinition = "TEXT")
    private String manualGradesJson;

    @Column(columnDefinition = "TEXT")
    private String trainerRemarks;

    private Instant submittedAt = Instant.now();
    private Instant gradedAt;

    public Submission() {}

    public int getFinalScore() { return autoScore + manualScore; }

    public Long getId() { return id; }
    public TestSession getSession() { return session; }
    public void setSession(TestSession session) { this.session = session; }
    public Assessment getAssessment() { return assessment; }
    public void setAssessment(Assessment assessment) { this.assessment = assessment; }
    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public int getAutoScore() { return autoScore; }
    public void setAutoScore(int autoScore) { this.autoScore = autoScore; }
    public int getManualScore() { return manualScore; }
    public void setManualScore(int manualScore) { this.manualScore = manualScore; }
    public int getTotalMarks() { return totalMarks; }
    public void setTotalMarks(int totalMarks) { this.totalMarks = totalMarks; }
    public int getTabSwitches() { return tabSwitches; }
    public void setTabSwitches(int tabSwitches) { this.tabSwitches = tabSwitches; }
    public int getIntegrityScore() { return integrityScore; }
    public void setIntegrityScore(int integrityScore) { this.integrityScore = integrityScore; }
    public String getAnswersJson() { return answersJson; }
    public void setAnswersJson(String answersJson) { this.answersJson = answersJson; }
    public String getManualGradesJson() { return manualGradesJson; }
    public void setManualGradesJson(String manualGradesJson) { this.manualGradesJson = manualGradesJson; }
    public String getTrainerRemarks() { return trainerRemarks; }
    public void setTrainerRemarks(String trainerRemarks) { this.trainerRemarks = trainerRemarks; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }
    public Instant getGradedAt() { return gradedAt; }
    public void setGradedAt(Instant gradedAt) { this.gradedAt = gradedAt; }
}
