package com.skillpulse.assess.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "questions")
public class Question {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "department_id")
    private Department department;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private QuestionType type;

    @Column(nullable = false, length = 25)
    private String difficulty = "Intermediate";

    @Column(nullable = false)
    private int marks = 10;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String prompt;

    /** JSON array string of option labels for MCQ / MULTI */
    @Column(columnDefinition = "TEXT")
    private String optionsJson;

    /** JSON array string of 0-based correct option indices (e.g. "[1]" or "[0,2,3]") */
    @Column(columnDefinition = "TEXT")
    private String correctIndicesJson;

    @Column(length = 40)
    private String language;

    @Column(columnDefinition = "TEXT")
    private String starterCode;

    @Column(columnDefinition = "TEXT")
    private String rubric;

    @Column(columnDefinition = "TEXT")
    private String explanation;

    public Question() {}

    public Long getId() { return id; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
    public QuestionType getType() { return type; }
    public void setType(QuestionType type) { this.type = type; }
    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }
    public int getMarks() { return marks; }
    public void setMarks(int marks) { this.marks = marks; }
    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }
    public String getOptionsJson() { return optionsJson; }
    public void setOptionsJson(String optionsJson) { this.optionsJson = optionsJson; }
    public String getCorrectIndicesJson() { return correctIndicesJson; }
    public void setCorrectIndicesJson(String correctIndicesJson) { this.correctIndicesJson = correctIndicesJson; }
    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }
    public String getStarterCode() { return starterCode; }
    public void setStarterCode(String starterCode) { this.starterCode = starterCode; }
    public String getRubric() { return rubric; }
    public void setRubric(String rubric) { this.rubric = rubric; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
}
