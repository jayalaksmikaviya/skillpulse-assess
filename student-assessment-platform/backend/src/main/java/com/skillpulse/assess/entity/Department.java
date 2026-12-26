package com.skillpulse.assess.entity;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "departments")
public class Department {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 60)
    private String slug;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 10)
    private String shortCode;

    @Column(length = 20)
    private String color;

    @Column(length = 20)
    private String bgColor;

    @Column(length = 120)
    private String leadTrainer;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "department_batches", joinColumns = @JoinColumn(name = "department_id"))
    @Column(name = "batch_name")
    private List<String> batches = new ArrayList<>();

    public Department() {}

    public Department(String slug, String name, String shortCode, String color, String bgColor, String leadTrainer, List<String> batches) {
        this.slug = slug;
        this.name = name;
        this.shortCode = shortCode;
        this.color = color;
        this.bgColor = bgColor;
        this.leadTrainer = leadTrainer;
        this.batches = batches != null ? new ArrayList<>(batches) : new ArrayList<>();
    }

    public Long getId() { return id; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getShortCode() { return shortCode; }
    public void setShortCode(String shortCode) { this.shortCode = shortCode; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
    public String getBgColor() { return bgColor; }
    public void setBgColor(String bgColor) { this.bgColor = bgColor; }
    public String getLeadTrainer() { return leadTrainer; }
    public void setLeadTrainer(String leadTrainer) { this.leadTrainer = leadTrainer; }
    public List<String> getBatches() { return batches; }
    public void setBatches(List<String> batches) { this.batches = batches; }
}
