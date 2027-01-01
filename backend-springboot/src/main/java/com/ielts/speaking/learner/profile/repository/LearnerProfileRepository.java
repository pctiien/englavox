package com.ielts.speaking.learner.profile.repository;

import com.ielts.speaking.learner.profile.entity.LearnerProfile;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface LearnerProfileRepository extends JpaRepository<LearnerProfile, UUID> {
}
