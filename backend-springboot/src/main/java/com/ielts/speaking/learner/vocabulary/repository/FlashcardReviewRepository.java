package com.ielts.speaking.learner.vocabulary.repository;

import com.ielts.speaking.learner.vocabulary.entity.FlashcardReview;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface FlashcardReviewRepository extends JpaRepository<FlashcardReview, UUID> {

    List<FlashcardReview> findByUserId(UUID userId);

    Optional<FlashcardReview> findByEntryIdAndUserId(UUID entryId, UUID userId);
}
