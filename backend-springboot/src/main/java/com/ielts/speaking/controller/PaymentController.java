package com.ielts.speaking.controller;

import com.ielts.speaking.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@Tag(name = "Payments", description = "VietQR payment orders for credit and Pro packages")
@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @Operation(summary = "Create a payment order",
            description = "Creates a PENDING order for CREDIT_10, CREDIT_30 or PRO_MONTHLY and returns "
                    + "the VietQR image URL with transfer note IELTS<orderCode>.")
    @PostMapping("/create-order")
    public ResponseEntity<Map<String, Object>> createOrder(
            @AuthenticationPrincipal UUID userId,
            @RequestParam("package_code") String packageCode
    ) {
        return ResponseEntity.ok(paymentService.createOrder(userId, packageCode));
    }

    @Operation(summary = "Get payment order status",
            description = "Returns the status of one of the authenticated user's payment orders.")
    @GetMapping("/orders/{orderCode}/status")
    public ResponseEntity<Map<String, Object>> getOrderStatus(
            @AuthenticationPrincipal UUID userId,
            @PathVariable long orderCode
    ) {
        return ResponseEntity.ok(paymentService.getOrderStatus(userId, orderCode));
    }
}
