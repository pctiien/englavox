package com.ielts.speaking.billing.scheduler;

import com.ielts.speaking.billing.service.PlanQueueService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Periodically advances user plan queues: expired plans become EXPIRED and the
 * next queued plan (in purchase order) becomes ACTIVE. Lazy refresh at API reads
 * covers the gap between ticks.
 */
@Component
public class PlanQueueScheduler {

    private final PlanQueueService planQueueService;

    public PlanQueueScheduler(PlanQueueService planQueueService) {
        this.planQueueService = planQueueService;
    }

    @Scheduled(fixedDelayString = "${app.plan-queue.refresh-ms:60000}", initialDelay = 15000)
    public void refreshQueues() {
        planQueueService.refreshAll(Instant.now());
    }
}
