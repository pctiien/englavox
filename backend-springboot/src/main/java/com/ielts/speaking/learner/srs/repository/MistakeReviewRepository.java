package com.ielts.speaking.learner.srs.repository;

import com.ielts.speaking.learner.srs.entity.MistakeReview;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MistakeReviewRepository extends JpaRepository<MistakeReview, UUID> {

    List<MistakeReview> findByUserId(UUID userId);

    Optional<MistakeReview> findByMistakeIdAndUserId(UUID mistakeId, UUID userId);
}
