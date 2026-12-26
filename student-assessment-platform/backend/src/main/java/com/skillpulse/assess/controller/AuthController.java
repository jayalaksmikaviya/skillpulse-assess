package com.skillpulse.assess.controller;

import com.skillpulse.assess.entity.Department;
import com.skillpulse.assess.entity.Role;
import com.skillpulse.assess.entity.User;
import com.skillpulse.assess.repository.DepartmentRepository;
import com.skillpulse.assess.repository.UserRepository;
import com.skillpulse.assess.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserRepository userRepo;
    private final DepartmentRepository deptRepo;
    private final PasswordEncoder encoder;
    private final JwtService jwtService;

    public AuthController(UserRepository userRepo, DepartmentRepository deptRepo,
                          PasswordEncoder encoder, JwtService jwtService) {
        this.userRepo = userRepo;
        this.deptRepo = deptRepo;
        this.encoder = encoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim();
        String password = body.getOrDefault("password", "");
        User user = userRepo.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));
        if (!encoder.matches(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }
        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole().name(), user.getFullName());
        return ResponseEntity.ok(Map.of("token", token, "user", toUserMap(user)));
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String fullName = body.getOrDefault("fullName", "").trim();
        String password = body.getOrDefault("password", "");
        String deptSlug = body.getOrDefault("departmentSlug", "java-fullstack");
        String batch = body.getOrDefault("batch", "");

        if (email.isBlank() || fullName.isBlank() || password.length() < 6) {
            throw new IllegalArgumentException("fullName, valid email, and password (min 6 chars) are required.");
        }
        if (userRepo.existsByEmailIgnoreCase(email)) {
            throw new IllegalStateException("Email is already registered: " + email);
        }

        Department dept = deptRepo.findBySlug(deptSlug)
                .orElseThrow(() -> new NoSuchElementException("Department not found: " + deptSlug));
        if (batch.isBlank() && !dept.getBatches().isEmpty()) {
            batch = dept.getBatches().get(0);
        }

        User user = userRepo.save(new User(fullName, email, encoder.encode(password), Role.STUDENT, dept, batch));
        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole().name(), user.getFullName());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("token", token, "user", toUserMap(user)));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(Authentication auth) {
        if (auth == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        User user = userRepo.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> new NoSuchElementException("User not found"));
        return ResponseEntity.ok(toUserMap(user));
    }

    private Map<String, Object> toUserMap(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("fullName", u.getFullName());
        m.put("email", u.getEmail());
        m.put("role", u.getRole().name());
        m.put("batch", u.getBatch());
        m.put("avgScore", u.getAvgScore());
        m.put("department", u.getDepartment() != null ? u.getDepartment().getSlug() : null);
        m.put("departmentName", u.getDepartment() != null ? u.getDepartment().getName() : "All Departments");
        return m;
    }
}
