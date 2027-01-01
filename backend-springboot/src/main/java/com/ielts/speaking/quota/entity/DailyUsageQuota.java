package com.ielts.speaking.quota.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(
        name = "daily_usage_quotas",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "usage_date"})
)
@Getter
@Setter
public class DailyUsageQuota {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "usage_date", nullable = false)
    private LocalDate usageDate;

    @Column(name = "free_used_count", nullable = false)
    private Integer freeUsedCount = 0;

    @Column(name = "free_seconds_used", nullable = false)
    private Integer freeSecondsUsed = 0;

    @Column(name = "roleplay_used_count", nullable = false)
    private Integer roleplayUsedCount = 0;

}
