package com.skillpulse.assess.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "assessments")
public class Assessment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 180)
    private String title;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(nullable = false, length = 25)
    private String difficulty = "Intermediate";

    @Column(nullable = false)
    private int durationMin = 30;

    @Column(nullable = false)
    private int passingScore = 65;

    @Column(nullable = false, length = 25)
    private String status = "Published"; // Published | Draft

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 120)
    private String createdBy;

    // Proctoring configuration
    private boolean requireFullscreen = true;
    private boolean blockCopyPaste = true;
    private boolean autoSubmitOnViolation = false;
    private int maxTabSwitches = 3;
    private boolean shuffleQuestions = false;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
            name = "assessment_questions",
            joinColumns = @JoinColumn(name = "assessment_id"),
            inverseJoinColumns = @JoinColumn(name = "question_id")
    )
    private List<Question> questions = new ArrayList<>();

    private Instant createdAt = Instant.now();

    public Assessment() {}

    public int getTotalMarks() {
        return questions.stream().mapToInt(Question::getMarks).sum();
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }
    public int getDurationMin() { return durationMin; }
    public void setDurationMin(int durationMin) { this.durationMin = durationMin; }
    public int getPassingScore() { return passingScore; }
    public void setPassingScore(int passingScore) { this.passingScore = passingScore; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
    public boolean isRequireFullscreen() { return requireFullscreen; }
    public void setRequireFullscreen(boolean requireFullscreen) { this.requireFullscreen = requireFullscreen; }
    public boolean isBlockCopyPaste() { return blockCopyPaste; }
    public void setBlockCopyPaste(boolean blockCopyPaste) { this.blockCopyPaste = blockCopyPaste; }
    public boolean isAutoSubmitOnViolation() { return autoSubmitOnViolation; }
    public void setAutoSubmitOnViolation(boolean autoSubmitOnViolation) { this.autoSubmitOnViolation = autoSubmitOnViolation; }
    public int getMaxTabSwitches() { return maxTabSwitches; }
    public void setMaxTabSwitches(int maxTabSwitches) { this.maxTabSwitches = maxTabSwitches; }
    public boolean isShuffleQuestions() { return shuffleQuestions; }
    public void setShuffleQuestions(boolean shuffleQuestions) { this.shuffleQuestions = shuffleQuestions; }
    public List<Question> getQuestions() { return questions; }
    public void setQuestions(List<Question> questions) { this.questions = questions; }
    public Instant getCreatedAt() { return createdAt; }
}
