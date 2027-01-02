package com.ielts.speaking.learner.mistake.repository;

import com.ielts.speaking.learner.mistake.entity.MistakeOccurrence;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MistakeOccurrenceRepository extends JpaRepository<MistakeOccurrence, Long> {

    boolean existsByMistakeIdAndSubmissionId(UUID mistakeId, UUID submissionId);

    List<MistakeOccurrence> findBySubmissionId(UUID submissionId);
}
