package com.ielts.speaking.controller;

import com.ielts.speaking.service.DiscountService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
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
    public ResponseEntity<List<Map<String, Object>>> list() {
        return ResponseEntity.ok(discountService.list());
    }

    @Operation(summary = "Create a discount")
    @PostMapping
    public ResponseEntity<Map<String, Object>> create(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(discountService.create(body));
    }

    @Operation(summary = "Update a discount")
    @PutMapping("/{id}")
    public ResponseEntity<Map<String, Object>> update(@PathVariable UUID id, @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(discountService.update(id, body));
    }

    @Operation(summary = "Enable/disable a discount")
    @PostMapping("/{id}/toggle")
    public ResponseEntity<Map<String, Object>> toggle(@PathVariable UUID id, @RequestParam("enabled") boolean enabled) {
        return ResponseEntity.ok(discountService.setEnabled(id, enabled));
    }

    @Operation(summary = "Delete a discount")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        discountService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
