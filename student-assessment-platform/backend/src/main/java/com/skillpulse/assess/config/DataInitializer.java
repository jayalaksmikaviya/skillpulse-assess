package com.skillpulse.assess.config;

import com.skillpulse.assess.entity.*;
import com.skillpulse.assess.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Seeds all 12 technical departments, trainers, students, technical questions,
 * sample assessments, and live hosted sessions (JFS482, SEC910, AWS207) on first boot.
 * Default demo password for all seeded users: password123
 */
@Component
public class DataInitializer implements CommandLineRunner {
    private final DepartmentRepository deptRepo;
    private final UserRepository userRepo;
    private final QuestionRepository questionRepo;
    private final AssessmentRepository assessmentRepo;
    private final TestSessionRepository sessionRepo;
    private final SessionParticipantRepository participantRepo;
    private final ProctorEventRepository eventRepo;
    private final PasswordEncoder encoder;

    public DataInitializer(DepartmentRepository deptRepo, UserRepository userRepo, QuestionRepository questionRepo,
                           AssessmentRepository assessmentRepo, TestSessionRepository sessionRepo,
                           SessionParticipantRepository participantRepo, ProctorEventRepository eventRepo,
                           PasswordEncoder encoder) {
        this.deptRepo = deptRepo;
        this.userRepo = userRepo;
        this.questionRepo = questionRepo;
        this.assessmentRepo = assessmentRepo;
        this.sessionRepo = sessionRepo;
        this.participantRepo = participantRepo;
        this.eventRepo = eventRepo;
        this.encoder = encoder;
    }

    @Override
    public void run(String... args) {
        if (deptRepo.count() > 0) return;

        String demoPass = encoder.encode("password123");

        List<Department> depts = deptRepo.saveAll(List.of(
                new Department("data-science", "Data Science", "DS", "#7c3aed", "#f5f3ff", "Dr. Kavitha Nair", List.of("DS-2026-A", "DS-2026-B")),
                new Department("java-fullstack", "Java Full Stack", "JFS", "#ea580c", "#fff7ed", "Karthik Subramanian", List.of("JFS-2026-A", "JFS-2026-B")),
                new Department("python-fullstack", "Python Full Stack", "PFS", "#2563eb", "#eff6ff", "Priya Menon", List.of("PFS-2026-A", "PFS-2026-B")),
                new Department("java-backend", "Java Backend Only", "JB", "#b45309", "#fffbeb", "Suresh Raghavan", List.of("JB-2026-A")),
                new Department("python-backend", "Python Backend Only", "PB", "#0d9488", "#f0fdfa", "Meera Krishnan", List.of("PB-2026-A")),
                new Department("frontend", "Frontend", "FE", "#db2777", "#fdf2f8", "Ananya Deshmukh", List.of("FE-2026-A", "FE-2026-B")),
                new Department("data-analyst", "Data Analyst", "DA", "#0284c7", "#f0f9ff", "Vikram Patel", List.of("DA-2026-A")),
                new Department("aws", "AWS", "AWS", "#d97706", "#fffbeb", "Rajesh Iyer", List.of("AWS-2026-A")),
                new Department("devops", "DevOps", "DO", "#059669", "#ecfdf5", "Arjun Verma", List.of("DO-2026-A", "DO-2026-B")),
                new Department("data-engineering", "Data Engineering", "DE", "#4f46e5", "#eef2ff", "Neha Kulkarni", List.of("DE-2026-A")),
                new Department("cybersecurity", "Cybersecurity", "CS", "#dc2626", "#fef2f2", "Deepak Sharma", List.of("CS-2026-A")),
                new Department("networking", "Networking", "NET", "#475569", "#f1f5f9", "Senthil Kumar", List.of("NET-2026-A"))
        ));

        Map<String, Department> bySlug = new java.util.HashMap<>();
        depts.forEach(d -> bySlug.put(d.getSlug(), d));

        // Seed Admin + 12 Lead Trainers
        userRepo.save(new User("Institute Admin", "admin@skillpulse.edu", demoPass, Role.ADMIN, null, "ALL"));
        for (Department d : depts) {
            String email = d.getSlug().replace("-", ".") + ".trainer@skillpulse.edu";
            userRepo.save(new User(d.getLeadTrainer(), email, demoPass, Role.TRAINER, d, d.getBatches().get(0)));
        }

        // Seed Demo Students across all 12 departments
        User stSneha = userRepo.save(student("Sneha Murugan", "sneha@student.edu", demoPass, bySlug.get("java-fullstack"), "JFS-2026-A", 86));
        User stAditya = userRepo.save(student("Aditya Joshi", "aditya@student.edu", demoPass, bySlug.get("java-fullstack"), "JFS-2026-A", 74));
        User stAarav = userRepo.save(student("Aarav Reddy", "aarav@student.edu", demoPass, bySlug.get("data-science"), "DS-2026-A", 82));
        userRepo.save(student("Ishita Chatterjee", "ishita@student.edu", demoPass, bySlug.get("python-fullstack"), "PFS-2026-A", 91));
        userRepo.save(student("Pranav Kapoor", "pranav@student.edu", demoPass, bySlug.get("java-backend"), "JB-2026-A", 79));
        userRepo.save(student("Ritika Sen", "ritika@student.edu", demoPass, bySlug.get("python-backend"), "PB-2026-A", 84));
        userRepo.save(student("Tanvi Malhotra", "tanvi@student.edu", demoPass, bySlug.get("frontend"), "FE-2026-A", 93));
        userRepo.save(student("Nikhil Menon", "nikhil@student.edu", demoPass, bySlug.get("data-analyst"), "DA-2026-A", 88));
        User stDivya = userRepo.save(student("Divya Ramesh", "divya@student.edu", demoPass, bySlug.get("aws"), "AWS-2026-A", 80));
        userRepo.save(student("Arvind Swamy", "arvind@student.edu", demoPass, bySlug.get("devops"), "DO-2026-A", 77));
        userRepo.save(student("Lakshmi Narayanan", "lakshmi@student.edu", demoPass, bySlug.get("data-engineering"), "DE-2026-A", 85));
        User stYashwant = userRepo.save(student("Yashwant Singh", "yashwant@student.edu", demoPass, bySlug.get("cybersecurity"), "CS-2026-A", 76));
        userRepo.save(student("Deepika Shankar", "deepika@student.edu", demoPass, bySlug.get("networking"), "NET-2026-A", 89));

        // Seed core questions across key tracks
        Question qJfs1 = questionRepo.save(mcq(bySlug.get("java-fullstack"), "Intermediate", 10,
                "In Spring Boot, which annotation combines @Controller and @ResponseBody to expose JSON REST endpoints?",
                "[\"@Service\",\"@RestController\",\"@ComponentScan\",\"@EnableJpaRepositories\"]", "[1]",
                "@RestController serializes return values to JSON/XML automatically."));
        Question qJfs2 = questionRepo.save(multi(bySlug.get("java-fullstack"), "Intermediate", 10,
                "Which statements are true about React state updates?",
                "[\"Updates may be batched asynchronously\",\"Mutating state directly triggers re-renders\",\"Functional updater prevents stale closures\",\"useEffect runs after paint\"]", "[0,2,3]"));
        Question qJfs3 = questionRepo.save(coding(bySlug.get("java-fullstack"), "Intermediate", 20, "java",
                "Implement a Spring Boot REST endpoint GET /api/students/{id} returning 200 OK or 404 Not Found.",
                "@RestController\n@RequestMapping(\"/api/students\")\npublic class StudentController {\n    // Your implementation\n}",
                "ResponseEntity (10m), constructor injection (5m), clean 404 handling (5m)."));

        Question qCs1 = questionRepo.save(mcq(bySlug.get("cybersecurity"), "Beginner", 10,
                "Which defense is the PRIMARY mitigation against SQL Injection attacks?",
                "[\"Base64 encoding\",\"Parameterized queries / Prepared statements\",\"Hiding port 5432\",\"Disabling JS\"]", "[1]",
                "Prepared statements strictly separate query structure from user data."));
        Question qCs2 = questionRepo.save(shortQ(bySlug.get("cybersecurity"), "Advanced", 15,
                "An alert shows brute-force SSH logins followed by success and outbound curl. Outline your first 4 IR steps.",
                "Containment (5m), credential revocation (5m), IOC/evidence preservation (5m)."));

        Question qAws1 = questionRepo.save(mcq(bySlug.get("aws"), "Intermediate", 10,
                "Which AWS service provides a globally distributed managed CDN integrated with S3 and WAF?",
                "[\"Amazon EBS\",\"Amazon CloudFront\",\"AWS Direct Connect\",\"Amazon SQS\"]", "[1]",
                "CloudFront caches at edge locations globally."));

        // Seed Assessments
        Assessment asJfs = new Assessment();
        asJfs.setTitle("Spring Boot & React Integration Test");
        asJfs.setDepartment(bySlug.get("java-fullstack"));
        asJfs.setDifficulty("Intermediate");
        asJfs.setDurationMin(45);
        asJfs.setPassingScore(65);
        asJfs.setCreatedBy("Karthik Subramanian");
        asJfs.setDescription("Covers REST controllers, React state discipline, and practical Spring Boot coding.");
        asJfs.setQuestions(List.of(qJfs1, qJfs2, qJfs3));
        asJfs = assessmentRepo.save(asJfs);

        Assessment asCs = new Assessment();
        asCs.setTitle("AppSec & Incident Response Drill");
        asCs.setDepartment(bySlug.get("cybersecurity"));
        asCs.setDifficulty("Advanced");
        asCs.setDurationMin(40);
        asCs.setPassingScore(70);
        asCs.setMaxTabSwitches(2);
        asCs.setAutoSubmitOnViolation(true);
        asCs.setCreatedBy("Deepak Sharma");
        asCs.setQuestions(List.of(qCs1, qCs2));
        asCs = assessmentRepo.save(asCs);

        Assessment asAws = new Assessment();
        asAws.setTitle("AWS Cloud Security & HA Checkpoint");
        asAws.setDepartment(bySlug.get("aws"));
        asAws.setDifficulty("Intermediate");
        asAws.setDurationMin(30);
        asAws.setPassingScore(70);
        asAws.setCreatedBy("Rajesh Iyer");
        asAws.setQuestions(List.of(qAws1));
        asAws = assessmentRepo.save(asAws);

        // Seed Live Hosted Sessions
        TestSession sJfs = new TestSession();
        sJfs.setAssessment(asJfs);
        sJfs.setDepartment(bySlug.get("java-fullstack"));
        sJfs.setTitle("JFS-2026-A Mid-Term Live Lab");
        sJfs.setBatch("JFS-2026-A");
        sJfs.setJoinCode("JFS482");
        sJfs.setMode("Live Proctored");
        sJfs.setStatus(SessionStatus.LIVE);
        sJfs.setHostName("Karthik Subramanian");
        sJfs.setDurationMin(45);
        sJfs.setBroadcastMessage("Reminder: Use constructor injection in Question 3 for full credit.");
        sJfs = sessionRepo.save(sJfs);

        participantRepo.save(participant(sJfs, stSneha, ParticipantStatus.IN_PROGRESS, 2, 3, 2, 0, true, 1620, 100));
        participantRepo.save(participant(sJfs, stAditya, ParticipantStatus.FLAGGED, 3, 3, 2, 2, false, 1580, 68));

        TestSession sCs = new TestSession();
        sCs.setAssessment(asCs);
        sCs.setDepartment(bySlug.get("cybersecurity"));
        sCs.setTitle("Cybersecurity Incident Drill — Live");
        sCs.setBatch("CS-2026-A");
        sCs.setJoinCode("SEC910");
        sCs.setMode("Live Proctored");
        sCs.setStatus(SessionStatus.LIVE);
        sCs.setHostName("Deepak Sharma");
        sCs.setDurationMin(40);
        sCs = sessionRepo.save(sCs);
        participantRepo.save(participant(sCs, stYashwant, ParticipantStatus.IN_PROGRESS, 1, 2, 1, 0, true, 1750, 100));

        TestSession sAws = new TestSession();
        sAws.setAssessment(asAws);
        sAws.setDepartment(bySlug.get("aws"));
        sAws.setTitle("AWS Architecture Checkpoint");
        sAws.setBatch("AWS-2026-A");
        sAws.setJoinCode("AWS207");
        sAws.setMode("Self-Paced");
        sAws.setStatus(SessionStatus.LIVE);
        sAws.setHostName("Rajesh Iyer");
        sAws.setDurationMin(30);
        sAws = sessionRepo.save(sAws);
        participantRepo.save(participant(sAws, stDivya, ParticipantStatus.NOT_STARTED, 1, 1, 0, 0, false, 1800, 100));

        eventRepo.save(new ProctorEvent(sJfs, stAditya, "TAB_SWITCH", "danger", "Aditya Joshi switched browser tabs twice during JFS482."));
        eventRepo.save(new ProctorEvent(sJfs, null, "BROADCAST", "info", "Karthik Subramanian broadcast a hint to session JFS482."));
        eventRepo.save(new ProctorEvent(sAws, null, "HOST", "success", "Rajesh Iyer launched AWS Architecture Checkpoint (Code: AWS207)."));

        // Ensure remaining student reference stays clean
        if (stAarav != null) {
            eventRepo.save(new ProctorEvent(null, stAarav, "ENROLL", "info", "Seeded 12 technical departments and demo rosters."));
        }
    }

    private User student(String name, String email, String pass, Department dept, String batch, int avg) {
        User u = new User(name, email, pass, Role.STUDENT, dept, batch);
        u.setAvgScore(avg);
        return u;
    }

    private Question mcq(Department d, String diff, int marks, String prompt, String optionsJson, String correctJson, String expl) {
        Question q = new Question();
        q.setDepartment(d); q.setType(QuestionType.MCQ); q.setDifficulty(diff); q.setMarks(marks);
        q.setPrompt(prompt); q.setOptionsJson(optionsJson); q.setCorrectIndicesJson(correctJson); q.setExplanation(expl);
        return q;
    }

    private Question multi(Department d, String diff, int marks, String prompt, String optionsJson, String correctJson) {
        Question q = new Question();
        q.setDepartment(d); q.setType(QuestionType.MULTI); q.setDifficulty(diff); q.setMarks(marks);
        q.setPrompt(prompt); q.setOptionsJson(optionsJson); q.setCorrectIndicesJson(correctJson);
        return q;
    }

    private Question coding(Department d, String diff, int marks, String lang, String prompt, String starter, String rubric) {
        Question q = new Question();
        q.setDepartment(d); q.setType(QuestionType.CODING); q.setDifficulty(diff); q.setMarks(marks);
        q.setLanguage(lang); q.setPrompt(prompt); q.setStarterCode(starter); q.setRubric(rubric);
        return q;
    }

    private Question shortQ(Department d, String diff, int marks, String prompt, String rubric) {
        Question q = new Question();
        q.setDepartment(d); q.setType(QuestionType.SHORT); q.setDifficulty(diff); q.setMarks(marks);
        q.setPrompt(prompt); q.setRubric(rubric);
        return q;
    }

    private SessionParticipant participant(TestSession s, User stu, ParticipantStatus status, int curQ, int totalQ,
                                           int answered, int tabs, boolean fs, int remSec, int integrity) {
        SessionParticipant p = new SessionParticipant();
        p.setSession(s); p.setStudent(stu); p.setStatus(status); p.setCurrentQ(curQ); p.setTotalQ(totalQ);
        p.setAnsweredCount(answered); p.setTabSwitches(tabs); p.setFullscreen(fs); p.setRemainingSec(remSec);
        p.setIntegrityScore(integrity); p.setLastHeartbeat(Instant.now());
        return p;
    }
}
