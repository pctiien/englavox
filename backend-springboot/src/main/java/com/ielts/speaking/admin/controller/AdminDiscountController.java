package com.ielts.speaking.admin.controller;

import com.ielts.speaking.billing.dto.DiscountRequest;
import com.ielts.speaking.billing.dto.DiscountResponse;
import com.ielts.speaking.billing.service.DiscountService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Tag(name = "Admin Discounts", description = "Flexible discount campaigns (requires ROLE_ADMIN)")
@RestController
@RequestMapping("/api/v1/admin/discounts")
public class AdminDiscountController {

    private final DiscountService discountService;

    public AdminDiscountController(DiscountService discountService) {
        this.discountService = discountService;
    }

    @Operation(summary = "List discounts")
    @GetMapping
    public ResponseEntity<List<DiscountResponse>> list() {
        return ResponseEntity.ok(discountService.list());
    }

    @Operation(summary = "Create a discount")
    @PostMapping
    public ResponseEntity<DiscountResponse> create(@RequestBody DiscountRequest body) {
        return ResponseEntity.ok(discountService.create(body));
    }

    @Operation(summary = "Update a discount")
    @PutMapping("/{id}")
    public ResponseEntity<DiscountResponse> update(@PathVariable UUID id, @RequestBody DiscountRequest body) {
        return ResponseEntity.ok(discountService.update(id, body));
    }

    @Operation(summary = "Enable/disable a discount")
    @PostMapping("/{id}/toggle")
    public ResponseEntity<DiscountResponse> toggle(@PathVariable UUID id, @RequestParam("enabled") boolean enabled) {
        return ResponseEntity.ok(discountService.setEnabled(id, enabled));
    }

    @Operation(summary = "Delete a discount")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        discountService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
