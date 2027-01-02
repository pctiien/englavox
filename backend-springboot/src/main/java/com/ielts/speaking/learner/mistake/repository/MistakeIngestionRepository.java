package com.ielts.speaking.learner.mistake.repository;

import com.ielts.speaking.learner.mistake.entity.MistakeIngestion;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MistakeIngestionRepository extends JpaRepository<MistakeIngestion, UUID> {

    boolean existsBySubmissionId(UUID submissionId);
}
