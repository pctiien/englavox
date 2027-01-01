package com.ielts.speaking.billing.repository;

import com.ielts.speaking.billing.entity.PlanQueueStatus;
import com.ielts.speaking.billing.entity.UserPlanQueue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface UserPlanQueueRepository extends JpaRepository<UserPlanQueue, UUID> {

    List<UserPlanQueue> findByUserIdOrderByStartsAtAsc(UUID userId);

    List<UserPlanQueue> findByUserIdAndStatusOrderByStartsAtAsc(UUID userId, PlanQueueStatus status);

    List<UserPlanQueue> findByUserIdAndStatusInOrderByStartsAtAsc(UUID userId, List<PlanQueueStatus> statuses);

    long countByUserIdAndStatusIn(UUID userId, List<PlanQueueStatus> statuses);
}
