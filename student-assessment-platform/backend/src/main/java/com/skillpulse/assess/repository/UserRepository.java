package com.skillpulse.assess.repository;

import com.skillpulse.assess.entity.Role;
import com.skillpulse.assess.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    List<User> findByRole(Role role);
    List<User> findByDepartmentSlugAndRole(String slug, Role role);
    List<User> findByDepartmentSlugAndBatchAndRole(String slug, String batch, Role role);
}
