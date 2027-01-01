package com.ielts.speaking.billing.service;

import com.ielts.speaking.billing.dto.ActivePlanDto;
import com.ielts.speaking.billing.dto.PlanQueueItemDto;
import com.ielts.speaking.billing.entity.PlanQueueStatus;
import com.ielts.speaking.identity.entity.PlanType;
import com.ielts.speaking.billing.entity.SubscriptionPackage;
import com.ielts.speaking.identity.entity.User;
import com.ielts.speaking.billing.entity.UserPlanQueue;
import com.ielts.speaking.billing.repository.UserPlanQueueRepository;
import com.ielts.speaking.identity.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Time-based Pro plan queue: purchases are appended in purchase order and become
 * active one after another (e.g. an active monthly plan followed by a weekly
 * plan keeps the monthly benefits first, then switches to the weekly plan).
 *
 * Invariant: the first queued/active row whose {@code endsAt} is after {@code now}
 * is the active plan; {@code users.plan_type/plan_expires_at} mirror it.
 */
@Service
public class PlanQueueService {

    private final UserPlanQueueRepository queueRepository;
    private final UserRepository userRepository;

    public PlanQueueService(UserPlanQueueRepository queueRepository, UserRepository userRepository) {
        this.queueRepository = queueRepository;
        this.userRepository = userRepository;
    }

    /** Append a purchased package to the user's queue and compute its start/end. */
    @Transactional
    public UserPlanQueue enqueue(UUID userId, SubscriptionPackage pkg, UUID orderId, Instant now) {
        List<UserPlanQueue> pending = queueRepository
                .findByUserIdAndStatusInOrderByStartsAtAsc(userId, List.of(PlanQueueStatus.ACTIVE, PlanQueueStatus.QUEUED));
        Instant start = now;
        if (!pending.isEmpty()) {
            Instant lastEnd = pending.stream().map(UserPlanQueue::getEndsAt).max(Instant::compareTo).orElse(now);
            if (lastEnd.isAfter(now)) {
                start = lastEnd;
            }
        }
        UserPlanQueue entry = new UserPlanQueue();
        entry.setUserId(userId);
        entry.setPackageCode(pkg);
        entry.setOrderId(orderId);
        entry.setStatus(PlanQueueStatus.QUEUED);
        entry.setStartsAt(start);
        entry.setEndsAt(start.plusSeconds(pkg.getDurationDays() * 86400L));
        return queueRepository.save(entry);
    }

    /**
     * Activate the next queued plan for this user and synchronize users.plan_type /
     * plan_expires_at. Safe to call repeatedly (idempotent).
     */
    @Transactional
    public UserPlanQueue refresh(UUID userId, Instant now) {
        List<UserPlanQueue> rows = queueRepository.findByUserIdOrderByStartsAtAsc(userId);
        boolean changed = false;
        for (UserPlanQueue row : rows) {
            if (row.getStatus() == PlanQueueStatus.EXPIRED) continue;
            if (!row.getEndsAt().isAfter(now)) {
                row.setStatus(PlanQueueStatus.EXPIRED);
                changed = true;
            } else if (!row.getStartsAt().isAfter(now)) {
                if (row.getStatus() != PlanQueueStatus.ACTIVE) {
                    row.setStatus(PlanQueueStatus.ACTIVE);
                    row.setActivatedAt(now);
                    changed = true;
                }
            }
        }
        if (changed) queueRepository.saveAll(rows);

        UserPlanQueue active = rows.stream()
                .filter(r -> r.getStatus() != PlanQueueStatus.EXPIRED)
                .filter(r -> !r.getStartsAt().isAfter(now) && r.getEndsAt().isAfter(now))
                .findFirst().orElse(null);
        User user = userRepository.findById(userId).orElse(null);
        if (user != null) {
            PlanType target = active != null ? active.getPackageCode().getPlanType() : PlanType.FREE;
            Instant targetExpiry = active != null ? active.getEndsAt() : null;
            if (user.getPlanType() != target
                    || (targetExpiry == null && user.getPlanExpiresAt() != null)
                    || (targetExpiry != null && !targetExpiry.equals(user.getPlanExpiresAt()))) {
                user.setPlanType(target);
                user.setPlanExpiresAt(targetExpiry);
                userRepository.save(user);
            }
        }
        return active;
    }

    /** Flush every user that has at least one not-expired queue row. Used by the scheduler. */
    @Transactional
    public int refreshAll(Instant now) {
        List<UserPlanQueue> rows = queueRepository.findAll();
        Map<UUID, Boolean> users = new LinkedHashMap<>();
        for (UserPlanQueue row : rows) {
            if (row.getStatus() != PlanQueueStatus.EXPIRED) users.put(row.getUserId(), Boolean.TRUE);
        }
        int count = 0;
        for (UUID userId : users.keySet()) {
            refresh(userId, now);
            count++;
        }
        return count;
    }

    /** Queue rows for display: active first, then queued, oldest first. */
    public List<PlanQueueItemDto> queueView(UUID userId) {
        List<UserPlanQueue> rows = queueRepository.findByUserIdOrderByStartsAtAsc(userId);
        List<PlanQueueItemDto> out = new ArrayList<>();
        for (UserPlanQueue r : rows) {
            out.add(new PlanQueueItemDto(
                    r.getId().toString(),
                    r.getPackageCode().name(),
                    r.getPackageCode().getDisplayName(),
                    r.getStatus().name(),
                    r.getStartsAt().toString(),
                    r.getEndsAt().toString()));
        }
        return out;
    }

    public UserPlanQueue activeFor(UUID userId) {
        List<UserPlanQueue> rows = queueRepository.findByUserIdOrderByStartsAtAsc(userId);
        Instant now = Instant.now();
        return rows.stream()
                .filter(r -> r.getStatus() != PlanQueueStatus.EXPIRED)
                .filter(r -> !r.getStartsAt().isAfter(now) && r.getEndsAt().isAfter(now))
                .findFirst().orElse(null);
    }
}
