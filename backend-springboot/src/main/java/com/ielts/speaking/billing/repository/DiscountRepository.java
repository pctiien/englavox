package com.ielts.speaking.billing.repository;

import com.ielts.speaking.billing.entity.Discount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface DiscountRepository extends JpaRepository<Discount, UUID> {

    List<Discount> findAllByOrderByCreatedAtDesc();

    @Modifying
    @Query(value = """
        UPDATE discounts
        SET used_count = used_count + 1
        WHERE id = :id
          AND (max_uses IS NULL OR used_count < max_uses)
        """, nativeQuery = true)
    int consumeIfAvailable(@Param("id") UUID id);
}
