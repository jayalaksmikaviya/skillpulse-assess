package com.skillpulse.assess.repository;

import com.skillpulse.assess.entity.ProctorEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProctorEventRepository extends JpaRepository<ProctorEvent, Long> {
    List<ProctorEvent> findTop50BySessionIdOrderByCreatedAtDesc(Long sessionId);
    List<ProctorEvent> findTop50ByOrderByCreatedAtDesc();
}
