package com.ielts.speaking.billing.controller;

import com.ielts.speaking.billing.dto.OrderCreateResponse;
import com.ielts.speaking.billing.dto.OrderStatusResponse;
import com.ielts.speaking.billing.dto.PackageResponse;
import com.ielts.speaking.billing.dto.PaymentHistoryItem;
import com.ielts.speaking.billing.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Tag(name = "Payments", description = "VietQR payment orders for Pro plans (weekly/monthly/yearly)")
@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @Operation(summary = "Create a payment order",
            description = "Creates a PENDING order for PRO_WEEKLY, PRO_MONTHLY or PRO_YEARLY and returns "
                    + "the VietQR image URL with transfer note IELTS<orderCode>.")
    @PostMapping("/create-order")
    public ResponseEntity<OrderCreateResponse> createOrder(
            @AuthenticationPrincipal UUID userId,
            @RequestParam("package_code") String packageCode
    ) {
        return ResponseEntity.ok(paymentService.createOrder(userId, packageCode));
    }

    @Operation(summary = "Get payment order status",
            description = "Returns the status of one of the authenticated user's payment orders.")
    @GetMapping("/orders/{orderCode}/status")
    public ResponseEntity<OrderStatusResponse> getOrderStatus(
            @AuthenticationPrincipal UUID userId,
            @PathVariable long orderCode
    ) {
        return ResponseEntity.ok(paymentService.getOrderStatus(userId, orderCode));
    }

    @Operation(summary = "Payment history", description = "Returns the authenticated user's payment orders, newest first.")
    @GetMapping("/history")
    public ResponseEntity<java.util.List<PaymentHistoryItem>> getHistory(@AuthenticationPrincipal UUID userId) {
        return ResponseEntity.ok(paymentService.getHistory(userId));
    }

    @Operation(summary = "Package catalogue", description = "Lists PRO_WEEKLY/PRO_MONTHLY/PRO_YEARLY with current discounts.")
    @GetMapping("/packages")
    public ResponseEntity<java.util.List<PackageResponse>> getPackages() {
        return ResponseEntity.ok(paymentService.getPackages());
    }
}
