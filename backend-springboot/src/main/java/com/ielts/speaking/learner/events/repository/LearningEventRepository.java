package com.ielts.speaking.learner.events.repository;

import com.ielts.speaking.learner.events.entity.LearningEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LearningEventRepository extends JpaRepository<LearningEvent, Long> {
}
